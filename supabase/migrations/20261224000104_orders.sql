create type public.order_status as enum ('awaiting_provider','awaiting_payment','scheduled','on_the_way','arrived','awaiting_confirmation','completed','cancelled','expired','disputed');
create table public.orders(
  id uuid primary key, client_id uuid not null references public.profiles(id), provider_id uuid references public.providers(user_id),
  service_id uuid references public.services(id), offer_id uuid unique, title text not null, status public.order_status not null default 'awaiting_provider',
  price int not null check (price > 0), commission int not null, provider_net int generated always as (price - commission) stored,
  scheduled_at timestamptz, district text not null default '', status_since timestamptz not null default now(),
  proof_photo_path text, declined_by uuid[] not null default '{}', created_at timestamptz not null default now(),
  check (client_id is distinct from provider_id));
create index orders_client on public.orders(client_id, created_at desc);
create index orders_provider on public.orders(provider_id, created_at desc);
create index orders_waiting on public.orders(status, status_since) where status in ('awaiting_provider','awaiting_payment','awaiting_confirmation');
create table public.order_addresses(order_id uuid primary key references public.orders(id) on delete cascade, address text not null, point extensions.geography(point, 4326) not null, note text not null default '');
create table public.order_events(id bigint generated always as identity primary key, order_id uuid not null references public.orders(id) on delete cascade, actor_id uuid,
  from_status public.order_status, to_status public.order_status not null, point extensions.geography(point, 4326), at timestamptz not null default now());
create index order_events_order on public.order_events(order_id);

create function private.commission(price int) returns int language sql stable set search_path = '' as $$
  select round(price * commission_percent / 100.0)::int from public.app_settings
$$;
create function private.move(o public.orders, target public.order_status, at_point extensions.geography default null) returns void language plpgsql set search_path = '' as $$
begin
  update public.orders set status = target, status_since = now() where id = o.id;
  insert into public.order_events(order_id, actor_id, from_status, to_status, point) values (o.id, auth.uid(), o.status, target, at_point);
end $$;
create function private.lock_order(p_id uuid) returns public.orders language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if o.id is null or not coalesce(auth.uid() in (o.client_id, o.provider_id) or public.is_admin(), false) then perform private.fail('forbidden'); end if;
  return o;
end $$;
create function private.current_price(p_provider uuid, p_service uuid, p_seen int, here extensions.geography) returns int language plpgsql set search_path = '' as $$
declare v int;
begin
  select r.price into v from public.provider_prices r
    join public.providers p on p.user_id = r.provider_id join public.provider_locations l on l.user_id = p.user_id
    join public.services s on s.id = r.service_id join public.categories c on c.id = s.category_id
  where r.provider_id = p_provider and r.service_id = p_service and r.active and s.active and c.is_open
    and p.verification = 'approved' and p.is_ready and extensions.st_dwithin(l.shown, here, p.radius_m);
  if v is null then perform private.fail('provider_unavailable'); end if;
  if v is distinct from p_seen then perform private.fail('price_changed'); end if;
  return v;
end $$;

create function public.create_order(p_id uuid, p_service_id uuid, p_provider_id uuid, p_price_seen int, p_lat float8, p_lng float8,
  p_district text, p_address text, p_scheduled_at timestamptz default null, p_note text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); here extensions.geography := private.make_point(p_lat, p_lng); harga int; owner uuid;
begin
  select client_id into owner from public.orders where id = p_id;
  if owner = me then return p_id; elsif owner is not null then perform private.fail('forbidden'); end if;
  if p_provider_id = me then perform private.fail('own_service'); end if;
  if coalesce(trim(p_address), '') = '' then perform private.fail('address_required'); end if;
  if p_scheduled_at < now() - interval '10 minutes' or p_scheduled_at > now() + interval '60 days' then perform private.fail('invalid_time'); end if;
  harga := private.current_price(p_provider_id, p_service_id, p_price_seen, here);
  insert into public.orders(id, client_id, provider_id, service_id, title, price, commission, scheduled_at, district)
  select p_id, me, p_provider_id, s.id, s.name, harga, private.commission(harga), p_scheduled_at, left(coalesce(p_district, ''), 60) from public.services s where s.id = p_service_id
  on conflict (id) do nothing;
  if not found then
    if exists (select 1 from public.orders where id = p_id and client_id = me) then return p_id; end if;
    perform private.fail('forbidden');
  end if;
  insert into public.order_addresses values (p_id, left(trim(p_address), 300), here, left(coalesce(p_note, ''), 300));
  insert into public.order_events(order_id, actor_id, to_status) values (p_id, me, 'awaiting_provider');
  return p_id;
end $$;

-- provider_id kosong berarti penyedia menolak atau tidak menjawab, dan client perlu memilih yang lain.
create function private.release(o public.orders) returns void language sql set search_path = '' as $$
  update public.orders set provider_id = null, declined_by = declined_by || o.provider_id, status_since = now() where id = o.id
$$;
create function public.reassign_order(p_order_id uuid, p_provider_id uuid, p_price_seen int) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders := private.lock_order(p_order_id); harga int;
begin
  if o.client_id <> auth.uid() then perform private.fail('forbidden'); end if;
  if o.status <> 'awaiting_provider' or (o.provider_id is not null and o.status_since > now() - interval '10 minutes') then perform private.fail('invalid_transition'); end if;
  if p_provider_id = o.client_id then perform private.fail('own_service'); end if;
  harga := private.current_price(p_provider_id, o.service_id, p_price_seen, (select point from public.order_addresses where order_id = o.id));
  update public.orders set provider_id = p_provider_id, price = harga, commission = private.commission(harga), status_since = now() where id = o.id;
end $$;

create function public.respond_order(p_order_id uuid, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders := private.lock_order(p_order_id);
begin
  if o.provider_id is distinct from auth.uid() then perform private.fail('forbidden'); end if;
  if o.status <> 'awaiting_provider' then perform private.fail('invalid_transition'); end if;
  if o.status_since < now() - interval '10 minutes' then perform private.fail('too_late'); end if;
  if p_accept then perform private.move(o, 'awaiting_payment'); else perform private.release(o); end if;
end $$;

create function public.simulate_payment(p_order_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders := private.lock_order(p_order_id);
begin
  if (select payment_mode from public.app_settings) <> 'test' then perform private.fail('payment_not_test'); end if;
  if o.client_id <> auth.uid() and not public.is_admin() then perform private.fail('forbidden'); end if;
  if o.status <> 'awaiting_payment' then perform private.fail('invalid_transition'); end if;
  perform private.move(o, 'scheduled');
end $$;

-- p_from: status yang dilihat penyedia saat menekan tombol. Ketukan ganda tidak boleh melompati satu tahap.
create function public.advance_order(p_order_id uuid, p_from public.order_status, p_lat float8 default null, p_lng float8 default null, p_photo_path text default null)
returns public.order_status language plpgsql security definer set search_path = '' as $$
declare o public.orders := private.lock_order(p_order_id); target public.order_status;
begin
  if o.provider_id is distinct from auth.uid() then perform private.fail('forbidden'); end if;
  target := case o.status when 'scheduled' then 'on_the_way' when 'on_the_way' then 'arrived' when 'arrived' then 'awaiting_confirmation' end;
  if target is null or o.status <> p_from then perform private.fail('invalid_transition'); end if;
  if target = 'awaiting_confirmation' then
    if p_photo_path is null or p_photo_path not like auth.uid()::text || '/%' then perform private.fail('photo_required'); end if;
    update public.orders set proof_photo_path = p_photo_path where id = o.id;
  end if;
  perform private.move(o, target, case when p_lat is not null and p_lng is not null then private.make_point(p_lat, p_lng) end);
  return target;
end $$;

create function private.complete(o public.orders) returns void language plpgsql set search_path = '' as $$
begin
  perform private.move(o, 'completed');
  update public.providers set completed_count = completed_count + 1 where user_id = o.provider_id;
end $$;
create function public.confirm_order(p_order_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders := private.lock_order(p_order_id);
begin
  if o.client_id <> auth.uid() then perform private.fail('forbidden'); end if;
  if o.status <> 'awaiting_confirmation' then perform private.fail('invalid_transition'); end if;
  perform private.complete(o);
end $$;
create function public.cancel_order(p_order_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders := private.lock_order(p_order_id);
begin
  if not ((o.client_id = auth.uid() and o.status in ('awaiting_provider','awaiting_payment','scheduled','on_the_way'))
    or (o.provider_id = auth.uid() and o.status in ('awaiting_payment','scheduled','on_the_way'))) then perform private.fail('invalid_transition'); end if;
  perform private.move(o, 'cancelled');
end $$;

create function private.process_timeouts() returns int language plpgsql security definer set search_path = '' as $$
declare o public.orders; n int := 0;
begin
  for o in select * from public.orders where (status = 'awaiting_provider' and provider_id is not null and status_since < now() - interval '10 minutes')
      or (status = 'awaiting_payment' and status_since < now() - interval '60 minutes')
      or (status = 'awaiting_confirmation' and status_since < now() - interval '48 hours') for update skip locked loop
    if o.status = 'awaiting_provider' then perform private.release(o);
    elsif o.status = 'awaiting_payment' then perform private.move(o, 'expired');
    else perform private.complete(o); end if;
    n := n + 1;
  end loop;
  return n;
end $$;
create extension if not exists pg_cron;
select cron.schedule('begawe-timeouts', '* * * * *', 'select private.process_timeouts()');

create function private.is_party(p_order_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders where id = p_order_id and auth.uid() in (client_id, provider_id)) or public.is_admin()
$$;
alter table public.orders enable row level security;
alter table public.order_addresses enable row level security;
alter table public.order_events enable row level security;
revoke all on public.orders, public.order_addresses, public.order_events from anon, authenticated;
grant select on public.orders, public.order_addresses to authenticated;
grant select (id, order_id, from_status, to_status, at) on public.order_events to authenticated;
create policy read_party on public.orders for select to authenticated using ((select auth.uid()) in (client_id, provider_id) or (select public.is_admin()));
create policy read_party on public.order_addresses for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id
  and (o.client_id = (select auth.uid()) or (select public.is_admin()) or (o.provider_id = (select auth.uid()) and o.status in ('scheduled','on_the_way','arrived','awaiting_confirmation','disputed')))));
create policy read_party on public.order_events for select to authenticated using (private.is_party(order_id));
create policy read_order_party on public.profiles for select to authenticated using (exists (select 1 from public.orders o
  where (o.client_id = profiles.id and o.provider_id = (select auth.uid())) or (o.provider_id = profiles.id and o.client_id = (select auth.uid()))));

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_party to authenticated;
revoke execute on function public.create_order, public.reassign_order, public.respond_order, public.simulate_payment, public.advance_order, public.confirm_order, public.cancel_order from public, anon, authenticated;
grant execute on function public.create_order, public.reassign_order, public.respond_order, public.simulate_payment, public.advance_order, public.confirm_order, public.cancel_order to authenticated;
