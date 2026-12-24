-- Hanya titik terakhir, bukan riwayat perjalanan. Baris hilang begitu status keluar dari on_the_way.
create table public.order_tracks(
  order_id uuid primary key references public.orders(id) on delete cascade, lat float8, lng float8, at timestamptz,
  route text, route_meters int, route_seconds int, route_calls int not null default 0);

create function private.track_state() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'on_the_way' and old.status is distinct from new.status then insert into public.order_tracks(order_id) values (new.id) on conflict do nothing;
  elsif old.status = 'on_the_way' and new.status <> 'on_the_way' then delete from public.order_tracks where order_id = new.id; end if;
  return null;
end $$;
create trigger track_state after update on public.orders for each row execute function private.track_state();

create function public.share_location(p_order_id uuid, p_lat float8, p_lng float8, p_accuracy float8 default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order_id for share;
  if o.provider_id is distinct from private.me() then perform private.fail('forbidden'); end if;
  if o.status <> 'on_the_way' then return false; end if;
  perform private.make_point(p_lat, p_lng);
  if p_accuracy > 100 then return true; end if;
  update public.order_tracks set lat = p_lat, lng = p_lng, at = now() where order_id = o.id;
  perform realtime.send(jsonb_build_object('lat', p_lat, 'lng', p_lng, 'at', now()), 'location', 'order:' || o.id, true);
  return true;
end $$;

-- Dipakai Edge Function route. needs_fetch = true berarti Google perlu dipanggil; jatahnya 5 kali per pesanan.
create function public.begin_route(p_order_id uuid, p_force boolean default false)
returns table(needs_fetch boolean, from_lat float8, from_lng float8, to_lat float8, to_lng float8, route text, route_meters int, route_seconds int)
language plpgsql security definer set search_path = '' as $$
declare k public.order_tracks; dest extensions.geometry; need boolean;
begin
  if not private.is_party(p_order_id) then perform private.fail('forbidden'); end if;
  select * into k from public.order_tracks where order_id = p_order_id for update;
  need := k.lat is not null and k.route_calls < 5 and (k.route is null or p_force);
  if need then update public.order_tracks set route_calls = route_calls + 1 where order_id = p_order_id; end if;
  select point::extensions.geometry into dest from public.order_addresses where order_id = p_order_id;
  return query select coalesce(need, false), k.lat, k.lng, extensions.st_y(dest), extensions.st_x(dest), k.route, k.route_meters, k.route_seconds;
end $$;
create function public.save_route(p_order_id uuid, p_route text, p_meters int, p_seconds int) returns void language sql security definer set search_path = '' as $$
  update public.order_tracks set route = p_route, route_meters = p_meters, route_seconds = p_seconds where order_id = p_order_id
$$;
-- Titik tujuan untuk peta. Aturan bacanya sama dengan order_addresses karena berjalan sebagai pemanggil.
create function public.order_point(p_order_id uuid) returns table(lat float8, lng float8) language sql stable set search_path = '' as $$
  select extensions.st_y(point::extensions.geometry), extensions.st_x(point::extensions.geometry) from public.order_addresses where order_id = p_order_id
$$;

alter table public.order_tracks enable row level security;
revoke all on public.order_tracks from anon, authenticated;
grant select on public.order_tracks to authenticated;
create policy read_party on public.order_tracks for select to authenticated using (private.is_party(order_id));
revoke execute on function private.track_state from public, anon, authenticated;
revoke execute on function public.share_location, public.begin_route, public.save_route, public.order_point from public, anon, authenticated;
grant execute on function public.share_location, public.begin_route, public.order_point to authenticated;
grant execute on function public.save_route to service_role;
