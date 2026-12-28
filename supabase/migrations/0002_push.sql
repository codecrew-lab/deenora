-- DEENORA: reminders that arrive when the app is closed.
-- One row per browser that asked for them: its delivery address and the minutes to signal. No account id,
-- no city and no reminder text is stored; the device looks up its own words when the signal arrives.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.push_devices (
  id         uuid primary key default gen_random_uuid(),
  endpoint   text not null unique check (length(endpoint) < 1000),
  p256dh     text not null check (length(p256dh) between 80 and 100),
  auth       text not null check (length(auth) between 16 and 40),
  minutes    int[] not null default '{}' check (cardinality(minutes) <= 500), -- minutes since 1970, ascending
  next_at    int,
  updated_at timestamptz not null default now()
);
create index if not exists push_devices_next on public.push_devices (next_at) where next_at is not null;
alter table public.push_devices enable row level security; -- no policies: reached only through the functions below
revoke all on public.push_devices from public, anon, authenticated;

-- Whoever holds the (unguessable) delivery address owns the row. Only real push services are accepted,
-- so the sender can never be pointed at another website.
create or replace function public.push_save(p_endpoint text, p_p256dh text, p_auth text, p_minutes int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare n int := floor(extract(epoch from now()) / 60); ms int[];
begin
  if p_endpoint is null or p_endpoint !~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' then raise exception 'unknown push service'; end if;
  if cardinality(p_minutes) > 500 then raise exception 'too many times'; end if;
  if not exists (select 1 from public.push_devices where endpoint = p_endpoint) and (select count(*) from public.push_devices) >= 50000 then raise exception 'full'; end if;
  select coalesce(array_agg(m order by m), '{}') into ms from (select distinct m from unnest(p_minutes) m where m > n and m < n + 21600) x;
  insert into public.push_devices (endpoint, p256dh, auth, minutes, next_at) values (p_endpoint, p_p256dh, p_auth, ms, ms[1])
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, minutes = excluded.minutes, next_at = excluded.next_at, updated_at = now();
end $$;
create or replace function public.push_remove(p_endpoint text) returns void
language sql security definer set search_path = '' as $$ delete from public.push_devices where endpoint = p_endpoint $$;

-- The key is made here and never leaves the database except in the request the database itself sends.
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'deenora_push_key') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'deenora_push_key');
  end if;
end $$;
create or replace function public.push_key_ok(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from vault.decrypted_secrets where name = 'deenora_push_key' and decrypted_secret = p_key) $$;

-- Hands over the devices that are due and moves each to its next time. More than 10 minutes late is dropped.
create or replace function public.push_due(p_key text) returns table (id uuid, endpoint text, p256dh text, auth text, at int)
language plpgsql security definer set search_path = '' as $$
declare n int := floor(extract(epoch from now()) / 60);
begin
  if not public.push_key_ok(p_key) then raise exception 'not allowed'; end if;
  return query
  with due as (select d.id, d.minutes from public.push_devices d where d.next_at <= n order by d.next_at limit 400 for update skip locked),
  moved as (
    update public.push_devices d set
      minutes = coalesce((select array_agg(m order by m) from unnest(due.minutes) m where m > n), '{}'),
      next_at = (select min(m) from unnest(due.minutes) m where m > n)
    from due where d.id = due.id
    returning d.id, d.endpoint, d.p256dh, d.auth, (select max(m) from unnest(due.minutes) m where m <= n) as at)
  select moved.id, moved.endpoint, moved.p256dh, moved.auth, case when moved.at > n - 10 then moved.at end from moved;
end $$;
create or replace function public.push_gone(p_key text, p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.push_key_ok(p_key) then raise exception 'not allowed'; end if;
  delete from public.push_devices where id = any(p_ids);
end $$;

revoke all on function public.push_save(text, text, text, int[]), public.push_remove(text), public.push_key_ok(text), public.push_due(text), public.push_gone(text, uuid[]) from public, anon, authenticated;
grant execute on function public.push_save(text, text, text, int[]), public.push_remove(text) to anon, authenticated;
grant execute on function public.push_due(text), public.push_gone(text, uuid[]) to service_role;

-- Every minute, but the sender is called only when something is due.
select cron.schedule('deenora-push', '* * * * *', $$
  select net.http_post(url := 'https://wwqtrigcapeqqmyeyzln.supabase.co/functions/v1/push-send', body := '{}'::jsonb, timeout_milliseconds := 30000,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select decrypted_secret from vault.decrypted_secrets where name = 'deenora_push_key')))
  where exists (select 1 from public.push_devices where next_at <= floor(extract(epoch from now()) / 60)) $$);
select cron.schedule('deenora-push-tidy', '17 3 * * *', $$
  delete from public.push_devices where updated_at < now() - interval '45 days';
  delete from cron.job_run_details where end_time < now() - interval '3 days' $$);
