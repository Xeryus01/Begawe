create table public.push_tokens(token text primary key check (length(token) < 200), user_id uuid not null references public.profiles(id) on delete cascade);
create index push_tokens_user on public.push_tokens(user_id);
create table public.notifications(
  id bigint generated always as identity primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null, ref_id uuid not null, created_at timestamptz not null default now(), sent_at timestamptz);
create index notifications_user on public.notifications(user_id, created_at desc);
create unique index one_reminder on public.notifications(ref_id) where kind = 'confirm_reminder';

create function public.register_push_token(p_token text) returns void language sql security definer set search_path = '' as $$
  insert into public.push_tokens values (p_token, private.me()) on conflict (token) do update set user_id = excluded.user_id
$$;
create function public.forget_push_token(p_token text) returns void language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid()
$$;
create function private.notify(uid uuid, what text, ref uuid) returns void language sql set search_path = '' as $$
  insert into public.notifications(user_id, kind, ref_id) select uid, what, ref where uid is not null
$$;
create function private.order_notify() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'awaiting_provider' and new.provider_id is not null and (tg_op = 'INSERT' or new.provider_id is distinct from old.provider_id) then
    perform private.notify(new.provider_id, 'order_new', new.id);
  elsif tg_op = 'UPDATE' and new.status = 'awaiting_provider' and new.provider_id is null and old.provider_id is not null then
    perform private.notify(new.client_id, 'order_declined', new.id);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    case new.status
      when 'awaiting_payment' then perform private.notify(new.client_id, 'order_accepted', new.id);
      when 'scheduled' then perform private.notify(new.provider_id, 'order_scheduled', new.id);
      when 'on_the_way' then perform private.notify(new.client_id, 'order_on_the_way', new.id);
      when 'awaiting_confirmation' then perform private.notify(new.client_id, 'order_done', new.id);
      when 'cancelled' then
        perform private.notify(u, 'order_cancelled', new.id) from unnest(array[new.client_id, new.provider_id]) u where u is distinct from auth.uid();
      else null;
    end case;
  elsif tg_op = 'INSERT' and new.status = 'awaiting_payment' then
    perform private.notify(new.provider_id, 'offer_accepted', new.id);
  end if;
  return null;
end $$;
create trigger order_notify after insert or update on public.orders for each row execute function private.order_notify();
create function private.chat_notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.threads;
begin
  select * into t from public.threads where id = new.thread_id;
  if tg_table_name = 'offers' then perform private.notify(t.client_id, 'offer_new', t.id);
  else perform private.notify(u, 'message_new', t.id) from unnest(array[t.client_id, t.provider_id]) u where u is distinct from new.sender_id; end if;
  return null;
end $$;
create trigger chat_notify after insert on public.messages for each row execute function private.chat_notify();
create trigger chat_notify after insert on public.offers for each row execute function private.chat_notify();
create function private.inquiry_notify() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'check' then perform private.notify(new.provider_id, 'inquiry_new', new.id); end if;
  return null;
end $$;
create trigger inquiry_notify after insert on public.threads for each row execute function private.inquiry_notify();
create function private.remind() returns void language sql security definer set search_path = '' as $$
  insert into public.notifications(user_id, kind, ref_id) select client_id, 'confirm_reminder', id from public.orders
  where status = 'awaiting_confirmation' and status_since < now() - interval '24 hours' on conflict do nothing
$$;
select cron.schedule('begawe-remind', '*/10 * * * *', 'select private.remind()');

-- Kode masuk: hitung dan catat dalam satu langkah. Hanya Edge Function (service_role) yang boleh memanggil.
create table public.otp_sends(phone text not null, at timestamptz not null default now());
create index otp_sends_phone on public.otp_sends(phone, at);
create function public.otp_allowed(p_phone text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_phone));
  delete from public.otp_sends where at < now() - interval '1 day';
  if (select count(*) from public.otp_sends where phone = p_phone and at > now() - interval '15 minutes') >= 3 then return false; end if;
  insert into public.otp_sends(phone) values (p_phone);
  return true;
end $$;

alter table public.push_tokens enable row level security;
alter table public.notifications enable row level security;
alter table public.otp_sends enable row level security;
revoke all on public.push_tokens, public.notifications, public.otp_sends from anon, authenticated;
grant select on public.notifications to authenticated;
create policy read_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
revoke execute on function private.notify, private.order_notify, private.chat_notify, private.inquiry_notify, private.remind from public, anon, authenticated;
revoke execute on function public.register_push_token, public.forget_push_token, public.otp_allowed from public, anon, authenticated;
grant execute on function public.register_push_token, public.forget_push_token to authenticated;
grant execute on function public.otp_allowed to service_role;
