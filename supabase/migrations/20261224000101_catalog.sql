create extension if not exists postgis with schema extensions;
create schema private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 80),
  photo_path text,
  created_at timestamptz not null default now());
create table public.admins(user_id uuid primary key references auth.users(id) on delete cascade);
create table public.categories(
  id uuid primary key default gen_random_uuid(), name text not null unique,
  "group" text not null check ("group" in ('rumah','digital','studio')),
  is_open boolean not null default false, sort int not null default 0);
create table public.category_interest(
  category_id uuid references public.categories(id) on delete cascade,
  user_id uuid default auth.uid() references auth.users(id) on delete cascade,
  primary key (category_id, user_id));
create table public.services(
  id uuid primary key default gen_random_uuid(), category_id uuid not null references public.categories(id),
  name text not null, scope text not null default '', is_visit boolean not null default false, active boolean not null default true);
create table public.symptoms(
  id uuid primary key default gen_random_uuid(), category_id uuid not null references public.categories(id),
  label text not null, photo_hints text[] not null default '{}', danger boolean not null default false);
create table public.districts(id int primary key, name text not null unique, lat float8 not null, lng float8 not null);
create table public.app_settings(
  id int primary key default 1 check (id = 1),
  commission_percent int not null default 10 check (commission_percent between 0 and 50),
  payment_mode text not null default 'test' check (payment_mode in ('test','live')));
insert into public.app_settings default values;

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal', '') = 'aal2' and exists (select 1 from public.admins where user_id = auth.uid())
$$;

create function private.new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name) values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 80));
  return new;
end $$;
create trigger new_user after insert on auth.users for each row execute function private.new_user();

-- Hanya kesalahan yang pesannya berupa kode singkat; app menerjemahkannya di src/lib/errors.ts.
create function private.fail(code text) returns void language plpgsql set search_path = '' as $$
begin raise exception '%', code using errcode = 'P0001'; end $$;
create function private.me() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then perform private.fail('auth_required'); end if;
  return auth.uid();
end $$;

alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.category_interest enable row level security;
alter table public.services enable row level security;
alter table public.symptoms enable row level security;
alter table public.districts enable row level security;
alter table public.app_settings enable row level security;
revoke all on public.profiles, public.admins, public.categories, public.category_interest, public.services, public.symptoms, public.districts, public.app_settings from anon, authenticated;
grant select on public.categories, public.services, public.symptoms, public.districts, public.app_settings to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, photo_path) on public.profiles to authenticated;
grant select, insert, delete on public.category_interest to authenticated;
grant insert, update on public.categories, public.services, public.symptoms to authenticated;

create policy read_all on public.categories for select using (true);
create policy read_all on public.services for select using (true);
create policy read_all on public.symptoms for select using (true);
create policy read_all on public.districts for select using (true);
create policy read_all on public.app_settings for select using (true);
create policy admin_add on public.categories for insert to authenticated with check (public.is_admin());
create policy admin_edit on public.categories for update to authenticated using (public.is_admin());
create policy admin_add on public.services for insert to authenticated with check (public.is_admin());
create policy admin_edit on public.services for update to authenticated using (public.is_admin());
create policy admin_add on public.symptoms for insert to authenticated with check (public.is_admin());
create policy admin_edit on public.symptoms for update to authenticated using (public.is_admin());
create policy own on public.category_interest for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy read_own on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy edit_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()) and (photo_path is null or photo_path like (select auth.uid())::text || '/%'));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, '{image/jpeg}') on conflict do nothing;
create policy avatar_add on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
