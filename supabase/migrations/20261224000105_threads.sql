create table public.inquiries(
  id uuid primary key, client_id uuid not null references public.profiles(id), category_id uuid not null references public.categories(id), symptom_id uuid not null references public.symptoms(id),
  district text not null default '', point extensions.geography(point, 4326) not null, photo_paths text[] not null,
  status text not null default 'open' check (status in ('open','ordered','closed')), created_at timestamptz not null default now());
create index inquiries_client on public.inquiries(client_id, created_at desc);
create table public.threads(
  id uuid primary key default gen_random_uuid(), kind text not null check (kind in ('order','check','help')),
  client_id uuid not null references public.profiles(id), provider_id uuid references public.providers(user_id),
  inquiry_id uuid references public.inquiries(id), order_id uuid unique references public.orders(id), created_at timestamptz not null default now(),
  unique (inquiry_id, provider_id));
create unique index one_help_thread on public.threads(client_id) where kind = 'help';
create index threads_client on public.threads(client_id);
create index threads_provider on public.threads(provider_id);
create table public.messages(
  id uuid primary key, thread_id uuid not null references public.threads(id) on delete cascade, sender_id uuid not null default auth.uid() references public.profiles(id),
  body text check (length(body) between 1 and 2000), photo_path text, created_at timestamptz not null default now(), check (body is not null or photo_path is not null));
create index messages_thread on public.messages(thread_id, created_at);
create table public.offers(
  id uuid primary key default gen_random_uuid(), thread_id uuid not null references public.threads(id) on delete cascade, kind text not null check (kind in ('check','extra')),
  amount int not null check (amount between 1000 and 100000000), note text not null default '', is_visit boolean not null default false,
  status text not null default 'sent' check (status in ('sent','accepted','declined')), created_at timestamptz not null default now());
create unique index one_open_offer on public.offers(thread_id) where status = 'sent';
alter table public.orders add foreign key (offer_id) references public.offers(id);

create function private.is_member(p_thread_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.threads where id = p_thread_id and auth.uid() in (client_id, provider_id)) or public.is_admin()
$$;

create function public.create_inquiry(p_id uuid, p_symptom_id uuid, p_lat float8, p_lng float8, p_district text, p_photo_paths text[], p_provider_ids uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); here extensions.geography := private.make_point(p_lat, p_lng); s public.symptoms; chosen uuid[]; owner uuid;
begin
  select client_id into owner from public.inquiries where id = p_id;
  if owner = me then return p_id; elsif owner is not null then perform private.fail('forbidden'); end if;
  select * into s from public.symptoms where id = p_symptom_id;
  if s.id is null then perform private.fail('not_found'); end if;
  if s.danger then perform private.fail('danger_symptom'); end if;
  if coalesce(cardinality(p_photo_paths), 0) < 2 or cardinality(p_photo_paths) > 5
    or exists (select 1 from unnest(p_photo_paths) x where x is null or x not like me::text || '/%') then perform private.fail('photos_required'); end if;
  select array_agg(distinct x) into chosen from unnest(p_provider_ids) x where x <> me;
  if coalesce(cardinality(chosen), 0) = 0 then perform private.fail('provider_unavailable'); end if;
  if cardinality(chosen) > 3 then perform private.fail('too_many_providers'); end if;
  if (select count(distinct p.user_id) from public.providers p join public.provider_prices r on r.provider_id = p.user_id and r.active
      join public.services v on v.id = r.service_id and v.category_id = s.category_id
      where p.user_id = any(chosen) and p.verification = 'approved' and p.is_ready) <> cardinality(chosen) then perform private.fail('provider_unavailable'); end if;
  insert into public.inquiries(id, client_id, category_id, symptom_id, district, point, photo_paths)
  values (p_id, me, s.category_id, s.id, left(coalesce(p_district, ''), 60), here, p_photo_paths);
  insert into public.threads(kind, client_id, provider_id, inquiry_id) select 'check', me, x, p_id from unnest(chosen) x;
  return p_id;
end $$;

create function private.lock_thread(p_id uuid) returns public.threads language plpgsql set search_path = '' as $$
declare t public.threads;
begin
  select * into t from public.threads where id = p_id for update;
  if t.id is null or not coalesce(auth.uid() in (t.client_id, t.provider_id), false) then perform private.fail('forbidden'); end if;
  return t;
end $$;
create function private.new_offer(t public.threads, p_kind text, p_amount int, p_note text, p_visit boolean) returns uuid language plpgsql set search_path = '' as $$
declare v uuid;
begin
  if t.provider_id is distinct from auth.uid() then perform private.fail('forbidden'); end if;
  if p_amount is null or p_amount < 1000 or p_amount > 100000000 then perform private.fail('invalid_price'); end if;
  if p_kind = 'check' and not exists (select 1 from public.inquiries where id = t.inquiry_id and status = 'open') then perform private.fail('invalid_transition'); end if;
  if p_kind = 'extra' and not exists (select 1 from public.orders where id = t.order_id and status = 'arrived') then perform private.fail('invalid_transition'); end if;
  update public.offers set status = 'declined' where thread_id = t.id and status = 'sent';
  insert into public.offers(thread_id, kind, amount, note, is_visit) values (t.id, p_kind, p_amount, left(coalesce(p_note, ''), 300), p_visit) returning id into v;
  return v;
end $$;
create function public.send_offer(p_thread_id uuid, p_kind text, p_amount int, p_note text default '') returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('check','extra') then perform private.fail('invalid_transition'); end if;
  return private.new_offer(private.lock_thread(p_thread_id), p_kind, p_amount, p_note, false);
end $$;
-- "Perlu dicek langsung": penawaran memakai harga kunjungan cek milik penyedia.
create function public.mark_needs_visit(p_thread_id uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare t public.threads := private.lock_thread(p_thread_id); harga int;
begin
  select r.price into harga from public.provider_prices r join public.services s on s.id = r.service_id and s.is_visit
    join public.inquiries i on i.id = t.inquiry_id and i.category_id = s.category_id where r.provider_id = t.provider_id and r.active limit 1;
  if harga is null then perform private.fail('no_visit_price'); end if;
  return private.new_offer(t, 'check', harga, '', true);
end $$;

create function public.accept_offer(p_offer_id uuid, p_order_id uuid default null, p_address text default null, p_scheduled_at timestamptz default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); f public.offers; t public.threads; i public.inquiries; o public.orders; label text;
begin
  select * into f from public.offers where id = p_offer_id;
  if f.id is null then perform private.fail('forbidden'); end if;
  if f.kind = 'extra' then select * into o from public.orders where id = (select order_id from public.threads where id = f.thread_id) for update;
  else select * into i from public.inquiries where id = (select inquiry_id from public.threads where id = f.thread_id) for update; end if;
  t := private.lock_thread(f.thread_id);
  if t.client_id <> me then perform private.fail('forbidden'); end if;
  select * into f from public.offers where id = p_offer_id for update;
  if f.kind = 'check' and f.status = 'accepted' then return (select id from public.orders where offer_id = f.id); end if;
  if f.status <> 'sent' then perform private.fail('invalid_transition'); end if;
  if f.kind = 'extra' then
    if o.status <> 'arrived' then perform private.fail('invalid_transition'); end if;
    update public.orders set price = price + f.amount, commission = private.commission(price + f.amount) where id = o.id;
    update public.offers set status = 'accepted' where id = f.id;
    return o.id;
  end if;
  if i.status <> 'open' then perform private.fail('invalid_transition'); end if;
  if p_order_id is null then perform private.fail('forbidden'); end if;
  if coalesce(trim(p_address), '') = '' then perform private.fail('address_required'); end if;
  if p_scheduled_at < now() - interval '10 minutes' or p_scheduled_at > now() + interval '60 days' then perform private.fail('invalid_time'); end if;
  update public.offers set status = 'accepted' where id = f.id;
  update public.offers set status = 'declined' where status = 'sent' and thread_id in (select id from public.threads where inquiry_id = i.id);
  update public.inquiries set status = 'ordered' where id = i.id;
  select case when f.is_visit then 'Kunjungan cek: ' else '' end || y.label into label from public.symptoms y where y.id = i.symptom_id;
  insert into public.orders(id, client_id, provider_id, offer_id, title, status, price, commission, scheduled_at, district)
  values (p_order_id, me, t.provider_id, f.id, label, 'awaiting_payment', f.amount, private.commission(f.amount), p_scheduled_at, i.district);
  insert into public.order_addresses values (p_order_id, left(trim(p_address), 300), i.point, '');
  insert into public.order_events(order_id, actor_id, to_status) values (p_order_id, me, 'awaiting_payment');
  update public.threads set order_id = p_order_id where id = t.id;
  return p_order_id;
end $$;
create function public.decline_offer(p_offer_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare f public.offers; t public.threads;
begin
  select * into f from public.offers where id = p_offer_id;
  if f.id is null then perform private.fail('forbidden'); end if;
  t := private.lock_thread(f.thread_id);
  if t.client_id <> auth.uid() then perform private.fail('forbidden'); end if;
  update public.offers set status = 'declined' where id = f.id and status = 'sent';
end $$;
create function public.open_help_thread() returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); v uuid;
begin
  insert into public.threads(kind, client_id) values ('help', me) on conflict do nothing;
  select id into v from public.threads where kind = 'help' and client_id = me;
  return v;
end $$;

create function private.order_changed() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'awaiting_payment' and new.offer_id is null then
    insert into public.threads(kind, client_id, provider_id, order_id) values ('order', new.client_id, new.provider_id, new.id) on conflict do nothing;
  end if;
  perform realtime.send(jsonb_build_object('id', new.id, 'status', new.status), 'order', 'user:' || new.client_id, true);
  if new.provider_id is not null then perform realtime.send(jsonb_build_object('id', new.id, 'status', new.status), 'order', 'user:' || new.provider_id, true); end if;
  return null;
end $$;
create trigger order_changed after insert or update on public.orders for each row execute function private.order_changed();
create function private.thread_changed() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(to_jsonb(new), tg_argv[0], 'thread:' || new.thread_id, true);
  return null;
end $$;
create trigger sent after insert on public.messages for each row execute function private.thread_changed('message');
create trigger offered after insert or update on public.offers for each row execute function private.thread_changed('offer');

create function private.can_listen(topic text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare id uuid;
begin
  id := split_part(topic, ':', 2)::uuid;
  return case split_part(topic, ':', 1) when 'user' then id = auth.uid() when 'thread' then private.is_member(id) when 'order' then private.is_party(id) else false end;
exception when invalid_text_representation then return false;
end $$;
create policy begawe_listen on realtime.messages for select to authenticated using (extension = 'broadcast' and private.can_listen((select realtime.topic())));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 5242880, '{image/jpeg}') on conflict do nothing;
create function private.can_see_file(path text) returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(path, '/', 1) = auth.uid()::text or public.is_admin()
    or exists (select 1 from public.messages m join public.threads t on t.id = m.thread_id where m.photo_path = path and auth.uid() in (t.client_id, t.provider_id))
    or exists (select 1 from public.inquiries i join public.threads t on t.inquiry_id = i.id where path = any(i.photo_paths) and i.client_id::text = split_part(path, '/', 1) and t.provider_id = auth.uid())
    or exists (select 1 from public.orders o where o.proof_photo_path = path and o.client_id = auth.uid())
$$;
create index messages_photo on public.messages(photo_path) where photo_path is not null;
create policy attachment_add on storage.objects for insert to authenticated with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy attachment_read on storage.objects for select to authenticated using (bucket_id = 'attachments' and private.can_see_file(name));

alter table public.inquiries enable row level security;
alter table public.threads enable row level security;
alter table public.messages enable row level security;
alter table public.offers enable row level security;
revoke all on public.inquiries, public.threads, public.messages, public.offers from anon, authenticated;
grant select on public.threads, public.messages, public.offers to authenticated;
grant select (id, client_id, category_id, symptom_id, district, photo_paths, status, created_at) on public.inquiries to authenticated;
grant insert (id, thread_id, body, photo_path) on public.messages to authenticated;
create policy read_member on public.threads for select to authenticated using ((select auth.uid()) in (client_id, provider_id) or (select public.is_admin()));
create policy read_member on public.messages for select to authenticated using (private.is_member(thread_id));
create policy send_own on public.messages for insert to authenticated with check (sender_id = (select auth.uid()) and private.is_member(thread_id) and (photo_path is null or photo_path like (select auth.uid())::text || '/%'));
create policy read_member on public.offers for select to authenticated using (private.is_member(thread_id));
create policy read_member on public.inquiries for select to authenticated using (client_id = (select auth.uid()) or (select public.is_admin()) or exists (select 1 from public.threads t where t.inquiry_id = inquiries.id and t.provider_id = (select auth.uid())));
create policy read_thread_party on public.profiles for select to authenticated using (exists (select 1 from public.threads t
  where (t.client_id = profiles.id and t.provider_id = (select auth.uid())) or (t.provider_id = profiles.id and t.client_id = (select auth.uid()))));

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_party, private.is_member, private.can_listen, private.can_see_file to authenticated;
revoke execute on function public.create_inquiry, public.send_offer, public.mark_needs_visit, public.accept_offer, public.decline_offer, public.open_help_thread from public, anon, authenticated;
grant execute on function public.create_inquiry, public.send_offer, public.mark_needs_visit, public.accept_offer, public.decline_offer, public.open_help_thread to authenticated;
