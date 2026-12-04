-- =============================================================================
-- Ashiken Care — database schema + access rules (Supabase / Postgres)
--
-- Run this ONCE in your Supabase project: Dashboard → SQL Editor → New query →
-- paste this whole file → Run. It is safe to re-run (idempotent).
--
-- Who can see what (enforced by Postgres Row Level Security, not by the app,
-- so it holds even if someone tampers with the app):
--   • Admin            → everything: every supervisor, senior, plan, session.
--   • Care Supervisor  → only the seniors assigned to them, and those
--                        seniors' plans and session logs.
--   • Pending account  → nothing until an admin approves it.
--   • Exercise library → every active user can read; only admins can edit.
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. PROFILES — one row per app login (auto-created on sign-up)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text not null default '',
  phone       text,
  role        text not null default 'supervisor' check (role in ('admin', 'supervisor', 'user')),
  status      text not null default 'pending'    check (status in ('pending', 'active', 'disabled')),
  created_at  timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references public.profiles(id) on delete set null
);
-- roles: 'admin' | 'supervisor' (shown in the app as "Care Coach") | 'user' (general user)
-- (re-applied so running this file on an older database also picks up the 'user' role)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'supervisor', 'user'));

-- ---------------------------------------------------------------------------
-- 2. SENIORS — the people being cared for (records, not logins)
-- ---------------------------------------------------------------------------
create table if not exists public.seniors (
  id                 uuid primary key default gen_random_uuid(),
  full_name          text not null,
  age                int  check (age is null or (age between 18 and 120)),
  gender             text check (gender is null or gender in ('Female', 'Male', 'Other')),
  phone              text,
  address            text,
  emergency_contact  text,
  level              text not null default 'Beginner' check (level in ('Beginner', 'Intermediate', 'Advanced')),
  condition_ids      text[] not null default '{}',     -- care precautions (ids from the app's CONDITIONS list)
  notes              text,
  consent_given      boolean not null default false,   -- senior/guardian agreed to data being recorded
  consent_at         timestamptz,
  supervisor_id      uuid references public.profiles(id) on delete set null,
  created_by         uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  archived           boolean not null default false
);
create index if not exists seniors_supervisor_idx on public.seniors(supervisor_id);
-- age: adults only (18+); general users can be younger than the programme's seniors
alter table public.seniors drop constraint if exists seniors_age_check;
alter table public.seniors add constraint seniors_age_check check (age is null or (age between 18 and 120));

-- ---------------------------------------------------------------------------
-- 3. PLANS — each person's working draft (updated in place when regenerated)
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  id          uuid primary key default gen_random_uuid(),
  senior_id   uuid not null references public.seniors(id) on delete cascade,
  settings    jsonb not null,      -- level, precautions, ratio, dosage… used to build it
  day_plans   jsonb not null,      -- [{warmup:[…], main:[…], focus:[…]}, …]
  meta        jsonb not null default '{}'::jsonb,  -- warning text, pool sizes
  is_current  boolean not null default true,
  created_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists plans_senior_idx on public.plans(senior_id, created_at desc);

-- 3b. SAVED PLANS — frozen, date-stamped copies made only by "Save plan".
--     Never edited afterwards; only admins can delete.
create table if not exists public.saved_plans (
  id              uuid primary key default gen_random_uuid(),
  senior_id       uuid not null references public.seniors(id) on delete cascade,
  source_plan_id  uuid references public.plans(id) on delete set null,
  settings        jsonb not null,
  day_plans       jsonb not null,
  meta            jsonb not null default '{}'::jsonb,
  note            text,
  saved_by        uuid references public.profiles(id) on delete set null default auth.uid(),
  saved_by_name   text,
  saved_at        timestamptz not null default now()
);
create index if not exists saved_plans_senior_idx on public.saved_plans(senior_id, saved_at desc);

-- ---------------------------------------------------------------------------
-- 4. SESSIONS — each time a senior actually does a day of their plan
-- ---------------------------------------------------------------------------
create table if not exists public.sessions (
  id            uuid primary key default gen_random_uuid(),
  senior_id     uuid not null references public.seniors(id) on delete cascade,
  plan_id       uuid references public.plans(id) on delete set null,
  day_index     int not null default 0,
  session_date  date not null default current_date,
  completion    text not null default 'full' check (completion in ('full', 'partial', 'missed')),
  pain_score    int check (pain_score is null or pain_score between 0 and 10),
  notes         text,
  recorded_by   uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);
create index if not exists sessions_senior_idx on public.sessions(senior_id, session_date desc);

-- ---------------------------------------------------------------------------
-- 5. EXERCISES — the shared library (one row per exercise, body as JSON)
-- ---------------------------------------------------------------------------
create table if not exists public.exercises (
  id          text primary key,
  data        jsonb not null,
  sort_order  int not null default 0,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles(id) on delete set null default auth.uid()
);

-- ---------------------------------------------------------------------------
-- 6. HELPERS (security definer so policies can check roles without recursion)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin' and status = 'active');
$$;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and status = 'active');
$$;

create or replace function public.can_access_senior(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.seniors s
    where s.id = sid and s.supervisor_id = auth.uid() and public.is_active_user()
  );
$$;

-- New sign-up → profile. The app sends account_type in the sign-up metadata:
--   'user'  → general user, active immediately (sees only their own records)
--   anything else → Care Coach (role 'supervisor'), pending until an admin approves.
-- Nobody can sign themselves up as admin.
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Supervisors may edit their own name/phone, but never their own role/status.
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null when run from the SQL editor / server (trusted)
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role or new.status is distinct from old.status
       or new.approved_at is distinct from old.approved_at or new.approved_by is distinct from old.approved_by
       or new.email is distinct from old.email then
      raise exception 'Only an admin can change role, status or email';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- A supervisor can't hand a senior to someone else (only admins reassign).
create or replace function public.guard_senior_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and coalesce(current_setting('ashiken.system', true), '') <> 'on' then
    if tg_op = 'INSERT' then
      new.supervisor_id := auth.uid();
    elsif new.supervisor_id is distinct from old.supervisor_id then
      raise exception 'Only an admin can reassign a senior';
    end if;
  end if;
  if new.consent_given and (tg_op = 'INSERT' or not old.consent_given) then
    new.consent_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists seniors_guard on public.seniors;
create trigger seniors_guard before insert or update on public.seniors
  for each row execute function public.guard_senior_write();

-- Saving a new plan marks the senior's older plans as not current.
create or replace function public.retire_old_plans() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_current then
    update public.plans set is_current = false
     where senior_id = new.senior_id and id <> new.id and is_current;
  end if;
  return new;
end $$;

drop trigger if exists plans_retire on public.plans;
create trigger plans_retire after insert on public.plans
  for each row execute function public.retire_old_plans();

-- Saved plans: who/when are stamped by the database, not the app.
create or replace function public.stamp_saved_plan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.saved_at := now();
  if auth.uid() is not null then new.saved_by := auth.uid(); end if;
  select coalesce(nullif(full_name, ''), email) into new.saved_by_name
    from public.profiles where id = new.saved_by;
  return new;
end $$;

drop trigger if exists saved_plans_stamp on public.saved_plans;
create trigger saved_plans_stamp before insert on public.saved_plans
  for each row execute function public.stamp_saved_plan();

-- In-app "Delete my account" (Google Play requirement).
--   Care Coach / admin: login and profile deleted; their seniors stay with the
--     programme, unassigned, for an admin to hand to another Care Coach.
--   General user: login, profile AND their own records (profile, plans,
--     saved plans, sessions) are all deleted — it is their personal data.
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

-- ---------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
alter table public.profiles  enable row level security;
alter table public.seniors   enable row level security;
alter table public.plans     enable row level security;
alter table public.sessions  enable row level security;
alter table public.exercises enable row level security;
alter table public.saved_plans enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
drop policy if exists profiles_delete on public.profiles;
create policy profiles_delete on public.profiles for delete
  using (public.is_admin() and id <> auth.uid());

-- seniors
drop policy if exists seniors_select on public.seniors;
create policy seniors_select on public.seniors for select
  using (public.is_admin() or (supervisor_id = auth.uid() and public.is_active_user()));
drop policy if exists seniors_insert on public.seniors;
create policy seniors_insert on public.seniors for insert
  with check (public.is_admin() or public.is_active_user());
drop policy if exists seniors_update on public.seniors;
create policy seniors_update on public.seniors for update
  using (public.is_admin() or (supervisor_id = auth.uid() and public.is_active_user()))
  with check (public.is_admin() or supervisor_id = auth.uid());
drop policy if exists seniors_delete on public.seniors;
create policy seniors_delete on public.seniors for delete
  using (public.is_admin());

-- plans
drop policy if exists plans_all on public.plans;
create policy plans_all on public.plans for all
  using (public.can_access_senior(senior_id))
  with check (public.can_access_senior(senior_id));

-- saved plans: same visibility as plans; no editing; admin-only delete
drop policy if exists saved_plans_select on public.saved_plans;
create policy saved_plans_select on public.saved_plans for select
  using (public.can_access_senior(senior_id));
drop policy if exists saved_plans_insert on public.saved_plans;
create policy saved_plans_insert on public.saved_plans for insert
  with check (public.can_access_senior(senior_id));
drop policy if exists saved_plans_delete on public.saved_plans;
create policy saved_plans_delete on public.saved_plans for delete
  using (public.is_admin());

-- sessions
drop policy if exists sessions_all on public.sessions;
create policy sessions_all on public.sessions for all
  using (public.can_access_senior(senior_id))
  with check (public.can_access_senior(senior_id));

-- exercises
drop policy if exists exercises_select on public.exercises;
create policy exercises_select on public.exercises for select
  using (public.is_active_user());
drop policy if exists exercises_write on public.exercises;
create policy exercises_write on public.exercises for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 8. ADMIN REPORTING VIEW — one row per senior with activity counts
--    (security_invoker so it respects the policies above)
-- ---------------------------------------------------------------------------
create or replace view public.senior_overview with (security_invoker = true) as
select s.id, s.full_name, s.age, s.gender, s.level, s.condition_ids, s.archived,
       s.supervisor_id, p.full_name as supervisor_name, s.created_at,
       (select count(*) from public.sessions x where x.senior_id = s.id and x.completion <> 'missed') as sessions_done,
       (select count(*) from public.sessions x where x.senior_id = s.id and x.session_date >= current_date - 30 and x.completion <> 'missed') as sessions_30d,
       (select max(session_date) from public.sessions x where x.senior_id = s.id) as last_session,
       (select count(*) from public.plans pl where pl.senior_id = s.id) as plans_count,
       p.role as owner_role,  -- 'supervisor' = a Care Coach's client, 'user' = a general user's own record
       (select count(*) from public.saved_plans sp where sp.senior_id = s.id) as saved_plans_count,
       (select max(saved_at) from public.saved_plans sp where sp.senior_id = s.id) as last_saved_at
  from public.seniors s
  left join public.profiles p on p.id = s.supervisor_id;

-- ---------------------------------------------------------------------------
-- 9. STORAGE — bucket for exercise photos an admin uploads in the app
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('exercise-images', 'exercise-images', true)
on conflict (id) do nothing;

drop policy if exists "exercise images admin write" on storage.objects;
create policy "exercise images admin write" on storage.objects for insert
  with check (bucket_id = 'exercise-images' and public.is_admin());
drop policy if exists "exercise images admin update" on storage.objects;
create policy "exercise images admin update" on storage.objects for update
  using (bucket_id = 'exercise-images' and public.is_admin());

-- =============================================================================
-- AFTER RUNNING THIS: sign up in the app with your own email, then make
-- yourself the first admin by running (with your email):
--
--   update public.profiles set role = 'admin', status = 'active', approved_at = now()
--   where email = 'you@example.org';
-- =============================================================================
