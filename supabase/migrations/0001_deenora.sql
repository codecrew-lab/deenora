-- DEENORA: optional account sync.
-- One private document per user. The app works fully without an account; this table only holds
-- a copy of the same data so it can follow the user to another device.
create table if not exists public.user_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  revision   bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_state_is_object check (jsonb_typeof(data) = 'object'),
  constraint user_state_size check (pg_column_size(data) < 5000000)
);

alter table public.user_state enable row level security;
alter table public.user_state force row level security;

revoke all on public.user_state from anon, authenticated;
grant select, insert, delete on public.user_state to authenticated;
grant update (data) on public.user_state to authenticated;

create policy "read own"   on public.user_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own" on public.user_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own" on public.user_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own" on public.user_state for delete to authenticated using ((select auth.uid()) = user_id);

-- The server owns revision and timestamps, so two devices cannot silently overwrite each other:
-- a device updates "where revision = the one I last saw" and re-merges if no row matched.
create or replace function public.touch_user_state() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.revision := 1; new.created_at := now();
  else new.revision := old.revision + 1; new.created_at := old.created_at; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists touch_user_state on public.user_state;
create trigger touch_user_state before insert or update on public.user_state for each row execute function public.touch_user_state();
revoke all on function public.touch_user_state() from public, anon, authenticated;

-- Lets a signed-in person erase their own account and everything stored with it.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
