create type public.verification as enum ('pending','approved','rejected');
create table public.providers(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  verification public.verification not null default 'pending', reject_reason text,
  is_ready boolean not null default false, radius_m int not null default 10000 check (radius_m between 1000 and 50000),
  rating_avg numeric(3,2), rating_count int not null default 0, completed_count int not null default 0,
  submitted_at timestamptz not null default now());
-- shown: titik yang disamarkan ke kisi 0,005 derajat. Semua pencarian memakai titik ini,
-- supaya lokasi rumah penyedia tidak bisa ditebak dari banyak pencarian.
create table public.provider_locations(
  user_id uuid primary key references public.providers(user_id) on delete cascade,
  point extensions.geography(point, 4326) not null, shown extensions.geography(point, 4326) not null,
  updated_at timestamptz not null default now());
create index provider_locations_shown on public.provider_locations using gist (shown);
create table public.provider_prices(
  provider_id uuid references public.providers(user_id) on delete cascade, service_id uuid references public.services(id),
  price int not null check (price between 1000 and 100000000), active boolean not null default true,
  primary key (provider_id, service_id));
create index provider_prices_service on public.provider_prices(service_id) where active;
create table public.kyc_documents(user_id uuid primary key references public.providers(user_id) on delete cascade, ktp_path text not null, selfie_path text not null);
create table public.kyc_access_log(id bigint generated always as identity primary key, admin_id uuid not null, user_id uuid not null, at timestamptz not null default now());

create function private.make_point(lat float8, lng float8) returns extensions.geography language plpgsql immutable set search_path = '' as $$
begin
  if lat is null or lng is null or not (lat between -90 and 90) or not (lng between -180 and 180) then perform private.fail('location_required'); end if;
  return extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography;
end $$;
create function private.put_location(uid uuid, lat float8, lng float8) returns void language sql set search_path = '' as $$
  insert into public.provider_locations(user_id, point, shown)
  values (uid, private.make_point(lat, lng), private.make_point(round(lat / 0.005) * 0.005, round(lng / 0.005) * 0.005))
  on conflict (user_id) do update set point = excluded.point, shown = excluded.shown, updated_at = now()
$$;

create function public.set_price(p_service_id uuid, p_price int) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  if p_price is null or p_price < 1000 or p_price > 100000000 then perform private.fail('invalid_price'); end if;
  if not exists (select 1 from public.providers where user_id = me) then perform private.fail('not_provider'); end if;
  if not exists (select 1 from public.services s join public.categories c on c.id = s.category_id where s.id = p_service_id and s.active and c.is_open) then perform private.fail('service_unavailable'); end if;
  insert into public.provider_prices(provider_id, service_id, price) values (me, p_service_id, p_price)
  on conflict (provider_id, service_id) do update set price = excluded.price, active = true;
end $$;
create function public.remove_price(p_service_id uuid) returns void language sql security definer set search_path = '' as $$
  update public.provider_prices set active = false where provider_id = auth.uid() and service_id = p_service_id
$$;

create function public.submit_provider(p_ktp_path text, p_selfie_path text, p_lat float8, p_lng float8, p_prices jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); x jsonb;
begin
  if not exists (select 1 from auth.users where id = me and phone_confirmed_at is not null and coalesce(phone, '') <> '') then perform private.fail('phone_required'); end if;
  if exists (select 1 from public.providers where user_id = me and verification = 'approved') then perform private.fail('already_verified'); end if;
  if not exists (select 1 from public.profiles where id = me and trim(full_name) <> '') then perform private.fail('name_required'); end if;
  if p_ktp_path is null or p_selfie_path is null or p_ktp_path not like me::text || '/%' or p_selfie_path not like me::text || '/%' then perform private.fail('photos_required'); end if;
  if p_prices is null or jsonb_typeof(p_prices) <> 'array' or jsonb_array_length(p_prices) = 0 then perform private.fail('invalid_price'); end if;
  insert into public.providers(user_id) values (me)
  on conflict (user_id) do update set verification = 'pending', reject_reason = null, is_ready = false, submitted_at = now();
  insert into public.kyc_documents values (me, p_ktp_path, p_selfie_path)
  on conflict (user_id) do update set ktp_path = excluded.ktp_path, selfie_path = excluded.selfie_path;
  perform private.put_location(me, p_lat, p_lng);
  update public.provider_prices set active = false where provider_id = me;
  for x in select * from jsonb_array_elements(p_prices) loop
    perform public.set_price((x->>'service_id')::uuid, (x->>'price')::int);
  end loop;
end $$;

create function public.set_ready(p_ready boolean, p_lat float8 default null, p_lng float8 default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  if p_ready and not exists (select 1 from public.providers where user_id = me and verification = 'approved') then perform private.fail('not_verified'); end if;
  update public.providers set is_ready = p_ready where user_id = me;
  if p_ready and p_lat is not null and p_lng is not null then perform private.put_location(me, p_lat, p_lng); end if;
end $$;

create function public.review_provider(p_user_id uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.fail('forbidden'); end if;
  if not p_approve and coalesce(trim(p_reason), '') = '' then perform private.fail('reason_required'); end if;
  update public.providers set verification = case when p_approve then 'approved' else 'rejected' end::public.verification,
    reject_reason = case when p_approve then null else trim(p_reason) end, is_ready = is_ready and p_approve
  where user_id = p_user_id;
  if not found then perform private.fail('not_found'); end if;
end $$;

-- Satu-satunya jalan admin ke berkas KTP: catatan akses ditulis dalam transaksi yang sama.
create function public.open_kyc(p_user_id uuid) returns table(ktp_path text, selfie_path text) language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.fail('forbidden'); end if;
  insert into public.kyc_access_log(admin_id, user_id) values (auth.uid(), p_user_id);
  return query select k.ktp_path, k.selfie_path from public.kyc_documents k where k.user_id = p_user_id;
end $$;

alter table public.providers enable row level security;
alter table public.provider_locations enable row level security;
alter table public.provider_prices enable row level security;
alter table public.kyc_documents enable row level security;
alter table public.kyc_access_log enable row level security;
revoke all on public.providers, public.provider_locations, public.provider_prices, public.kyc_documents, public.kyc_access_log from anon, authenticated;
grant select on public.providers, public.provider_locations, public.provider_prices, public.kyc_access_log to authenticated;
create policy read_own on public.providers for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy read_own on public.provider_locations for select to authenticated using (user_id = (select auth.uid()));
create policy read_own on public.provider_prices for select to authenticated using (provider_id = (select auth.uid()) or (select public.is_admin()));
create policy admin_read on public.kyc_access_log for select to authenticated using ((select public.is_admin()));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('kyc', 'kyc', false, 5242880, '{image/jpeg}') on conflict do nothing;
create policy kyc_add on storage.objects for insert to authenticated with check (bucket_id = 'kyc' and (storage.foldername(name))[1] = (select auth.uid())::text);

revoke execute on function public.set_price, public.remove_price, public.submit_provider, public.set_ready, public.review_provider, public.open_kyc from public, anon, authenticated;
grant execute on function public.set_price, public.remove_price, public.submit_provider, public.set_ready, public.review_provider, public.open_kyc to authenticated;
