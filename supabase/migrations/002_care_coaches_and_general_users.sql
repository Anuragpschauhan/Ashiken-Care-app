-- =============================================================================
-- Update 002 — Care Coaches + general users
-- Run ONCE on your existing database: Supabase → SQL Editor → New query →
-- paste this whole file → Run. Safe to run again. Existing data is untouched.
--
-- What it changes:
--   1. Allows a third account role, 'user' (general user).
--   2. Sign-up: general users are active immediately; Care Coaches stay
--      pending until an admin approves (same as before).
--   3. "Delete my account" for a general user also deletes their own records.
--   4. Ages from 18 are accepted (general users may be younger than 40).
--   5. The senior_overview view gains owner_role, so the admin screens can tell
--      a Care Coach's client apart from a general user's own record.
-- The access rules (RLS policies) do not need to change: a general user's own
-- record is stored with supervisor_id = their own id, so the existing rule
-- "you see rows where supervisor_id is you; admins see everything" already
-- gives exactly the right access.
-- =============================================================================

-- 1. roles
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'supervisor', 'user'));

-- age range: adults 18+
alter table public.seniors drop constraint if exists seniors_age_check;
alter table public.seniors add constraint seniors_age_check check (age is null or (age between 18 and 120));

-- 2. sign-up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_general boolean := coalesce(new.raw_user_meta_data->>'account_type', '') = 'user';
begin
  insert into public.profiles (id, email, full_name, phone, role, status)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          new.raw_user_meta_data->>'phone',
          case when is_general then 'user' else 'supervisor' end,
          case when is_general then 'active' else 'pending' end)
  on conflict (id) do nothing;
  return new;
end $$;

-- 3. account deletion
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare my_role text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select role into my_role from public.profiles where id = auth.uid();
  perform set_config('ashiken.system', 'on', true);
  if my_role = 'user' then
    delete from public.seniors where supervisor_id = auth.uid();
  else
    update public.seniors set supervisor_id = null where supervisor_id = auth.uid();
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- 4. overview view
create or replace view public.senior_overview with (security_invoker = true) as
select s.id, s.full_name, s.age, s.gender, s.level, s.condition_ids, s.archived,
       s.supervisor_id, p.full_name as supervisor_name, s.created_at,
       (select count(*) from public.sessions x where x.senior_id = s.id and x.completion <> 'missed') as sessions_done,
       (select count(*) from public.sessions x where x.senior_id = s.id and x.session_date >= current_date - 30 and x.completion <> 'missed') as sessions_30d,
       (select max(session_date) from public.sessions x where x.senior_id = s.id) as last_session,
       (select count(*) from public.plans pl where pl.senior_id = s.id) as plans_count,
       p.role as owner_role   -- 'supervisor' = a Care Coach's client, 'user' = a general user's own record
  from public.seniors s
  left join public.profiles p on p.id = s.supervisor_id;
