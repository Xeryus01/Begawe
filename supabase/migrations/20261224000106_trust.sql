create table public.reviews(
  order_id uuid references public.orders(id) on delete cascade, author_id uuid references public.profiles(id), target_id uuid not null references public.profiles(id),
  stars int not null check (stars between 1 and 5), body text not null default '', created_at timestamptz not null default now(), primary key (order_id, author_id));
create index reviews_target on public.reviews(target_id);
create table public.disputes(
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade, opened_by uuid not null, reason text not null,
  resolution text, resolved_by uuid, resolved_at timestamptz, created_at timestamptz not null default now());
create unique index one_open_dispute on public.disputes(order_id) where resolved_at is null;

create function public.submit_review(p_order_id uuid, p_stars int, p_body text default '') returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders := private.lock_order(p_order_id); me uuid := auth.uid(); target uuid;
begin
  if me not in (o.client_id, o.provider_id) then perform private.fail('forbidden'); end if;
  if o.status <> 'completed' then perform private.fail('invalid_transition'); end if;
  if p_stars is null or p_stars not between 1 and 5 then perform private.fail('invalid_stars'); end if;
  target := case when me = o.client_id then o.provider_id else o.client_id end;
  insert into public.reviews(order_id, author_id, target_id, stars, body) values (o.id, me, target, p_stars, left(coalesce(p_body, ''), 1000)) on conflict do nothing;
  if not found then perform private.fail('already_reviewed'); end if;
  -- Kunci baris penyedia dulu supaya dua ulasan bersamaan tidak saling menimpa.
  if me = o.client_id then
    perform 1 from public.providers where user_id = target for update;
    update public.providers set (rating_avg, rating_count) = (select avg(r.stars), count(*) from public.reviews r join public.orders x on x.id = r.order_id and x.provider_id = target where r.target_id = target) where user_id = target;
  end if;
end $$;
create function public.report_problem(p_order_id uuid, p_reason text) returns uuid language plpgsql security definer set search_path = '' as $$
declare o public.orders := private.lock_order(p_order_id); v uuid;
begin
  if auth.uid() not in (o.client_id, o.provider_id) then perform private.fail('forbidden'); end if;
  if o.status not in ('arrived','awaiting_confirmation') then perform private.fail('invalid_transition'); end if;
  if coalesce(trim(p_reason), '') = '' then perform private.fail('reason_required'); end if;
  perform private.move(o, 'disputed');
  insert into public.disputes(order_id, opened_by, reason) values (o.id, auth.uid(), left(trim(p_reason), 1000)) returning id into v;
  return v;
end $$;
create function public.resolve_dispute(p_dispute_id uuid, p_outcome text, p_note text) returns void language plpgsql security definer set search_path = '' as $$
declare d public.disputes; o public.orders;
begin
  if not public.is_admin() then perform private.fail('forbidden'); end if;
  if p_outcome is null or p_outcome not in ('complete','cancel') then perform private.fail('invalid_transition'); end if;
  if coalesce(trim(p_note), '') = '' then perform private.fail('reason_required'); end if;
  select * into d from public.disputes where id = p_dispute_id;
  if d.id is null then perform private.fail('not_found'); end if;
  o := private.lock_order(d.order_id);
  if o.status <> 'disputed' then perform private.fail('invalid_transition'); end if;
  if p_outcome = 'complete' then perform private.complete(o); else perform private.move(o, 'cancelled'); end if;
  update public.disputes set resolution = p_outcome || ': ' || left(trim(p_note), 1000), resolved_by = auth.uid(), resolved_at = now() where id = d.id;
end $$;
alter table public.reviews enable row level security;
alter table public.disputes enable row level security;
revoke all on public.reviews, public.disputes from anon, authenticated;
grant select on public.reviews, public.disputes to authenticated;
create policy read_party on public.reviews for select to authenticated using (private.is_party(order_id));
create policy read_party on public.disputes for select to authenticated using (private.is_party(order_id));
revoke execute on function public.submit_review, public.report_problem, public.resolve_dispute from public, anon, authenticated;
grant execute on function public.submit_review, public.report_problem, public.resolve_dispute to authenticated;
