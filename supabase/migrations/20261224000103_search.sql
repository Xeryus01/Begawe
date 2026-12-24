create function public.search_providers(p_service_id uuid, p_lat float8, p_lng float8, p_sort text default 'recommended')
returns table(provider_id uuid, name text, photo_path text, price int, distance_m int, rating numeric, rating_count int, approx_lat float8, approx_lng float8, reason text)
language plpgsql stable security definer set search_path = '' as $$
declare here extensions.geography := private.make_point(p_lat, p_lng);
begin
  return query
  with near as (
    select p.user_id, f.full_name, f.photo_path as photo, r.price as harga, p.radius_m, p.rating_avg, p.rating_count as n, l.shown,
      extensions.st_distance(l.shown, here) as d
    from public.provider_locations l
    join public.providers p on p.user_id = l.user_id
    join public.provider_prices r on r.provider_id = p.user_id and r.service_id = p_service_id and r.active
    join public.services s on s.id = r.service_id and s.active
    join public.categories c on c.id = s.category_id and c.is_open
    join public.profiles f on f.id = p.user_id
    where p.verification = 'approved' and p.is_ready and p.user_id is distinct from auth.uid()
      and extensions.st_dwithin(l.shown, here, 50000) and extensions.st_dwithin(l.shown, here, p.radius_m)
  ), scored as (
    select *, min(harga) over () as low, min(d) over () as close, max(rating_avg) filter (where n >= 3) over () as best,
      0.40 * (min(harga) over ()::numeric / harga) + 0.35 * (1 - least(d / radius_m, 1)) + 0.25 * (coalesce(rating_avg, 4) / 5) as score
    from near
  )
  select user_id, full_name, photo, harga, greatest(500, ceil(d / 500) * 500)::int, rating_avg, n,
    extensions.st_y(shown::extensions.geometry), extensions.st_x(shown::extensions.geometry),
    case when harga = low then 'Termurah' when d = close then 'Terdekat' when n >= 3 and rating_avg = best then 'Rating terbaik' else 'Seimbang harga dan jarak' end
  from scored
  order by case when p_sort = 'cheapest' then harga end, case when p_sort = 'nearest' then d end,
    case when p_sort = 'rating' then rating_avg end desc nulls last, score desc, user_id
  limit 20;
end $$;
revoke execute on function public.search_providers from public;
grant execute on function public.search_providers to anon, authenticated;
