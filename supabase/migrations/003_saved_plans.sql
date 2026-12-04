-- =============================================================================
-- Update 003 — Saved plans (separate "Save plan" and "Print / PDF")
-- Run ONCE on your existing database: Supabase → SQL Editor → New query →
-- paste this whole file → Run. Safe to run again. Existing data is untouched.
--
-- What it changes:
--   1. New table saved_plans: a frozen, date-stamped copy of a plan, created
--      only when someone presses "Save plan". Generating, reshuffling and
--      printing never create one.
--   2. Saved plans can't be edited afterwards (it is a care record). Only an
--      admin can delete one. Who saved it and when is filled in by the
--      database, so it can't be faked from the app.
--   3. Same visibility as plans: a Care Coach sees saved plans of their own
--      seniors, a general user only their own, admins everything.
--   4. senior_overview gains saved_plans_count and last_saved_at for reports.
--   5. When a senior/general user's record is deleted, their saved plans go
--      with it (on delete cascade) — so "Delete my account" for a general
--      user also removes their saved plans, with no change to that function.
-- The existing plans table stays — it now holds each person's one working
-- draft (the app updates it in place instead of adding a row per Generate).
-- =============================================================================

create table if not exists public.saved_plans (
  id              uuid primary key default gen_random_uuid(),
  senior_id       uuid not null references public.seniors(id) on delete cascade,
  source_plan_id  uuid references public.plans(id) on delete set null,  -- the draft it was saved from
  settings        jsonb not null,                    -- level, precautions, ratio, dosage…
  day_plans       jsonb not null,                    -- full snapshot of every day's exercises
  meta            jsonb not null default '{}'::jsonb,
  note            text,                              -- optional, e.g. "after knee review"
  saved_by        uuid references public.profiles(id) on delete set null default auth.uid(),
  saved_by_name   text,                              -- kept even if that account is later deleted
  saved_at        timestamptz not null default now()
);
create index if not exists saved_plans_senior_idx on public.saved_plans(senior_id, saved_at desc);

-- Stamp who/when on the server side.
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

alter table public.saved_plans enable row level security;

drop policy if exists saved_plans_select on public.saved_plans;
create policy saved_plans_select on public.saved_plans for select
  using (public.can_access_senior(senior_id));
drop policy if exists saved_plans_insert on public.saved_plans;
create policy saved_plans_insert on public.saved_plans for insert
  with check (public.can_access_senior(senior_id));
-- no update policy → nobody can edit a saved plan through the app
drop policy if exists saved_plans_delete on public.saved_plans;
create policy saved_plans_delete on public.saved_plans for delete
  using (public.is_admin());

grant select, insert, delete on public.saved_plans to authenticated;

-- Reporting view: add saved-plan counts (new columns go at the end).
create or replace view public.senior_overview with (security_invoker = true) as
select s.id, s.full_name, s.age, s.gender, s.level, s.condition_ids, s.archived,
       s.supervisor_id, p.full_name as supervisor_name, s.created_at,
       (select count(*) from public.sessions x where x.senior_id = s.id and x.completion <> 'missed') as sessions_done,
       (select count(*) from public.sessions x where x.senior_id = s.id and x.session_date >= current_date - 30 and x.completion <> 'missed') as sessions_30d,
       (select max(session_date) from public.sessions x where x.senior_id = s.id) as last_session,
       (select count(*) from public.plans pl where pl.senior_id = s.id) as plans_count,
       p.role as owner_role,
       (select count(*) from public.saved_plans sp where sp.senior_id = s.id) as saved_plans_count,
       (select max(saved_at) from public.saved_plans sp where sp.senior_id = s.id) as last_saved_at
  from public.seniors s
  left join public.profiles p on p.id = s.supervisor_id;

-- -----------------------------------------------------------------------------
-- OPTIONAL — only if you want each person's plan as it is today to appear in
-- their "Saved plans" list. Remove the leading "-- " from the 4 lines below and
-- run them ONCE. They copy each current draft in as a saved plan noted
-- "Imported when saved plans were introduced", dated today.
-- -----------------------------------------------------------------------------
-- insert into public.saved_plans (senior_id, source_plan_id, settings, day_plans, meta, note)
-- select senior_id, id, settings, day_plans, meta, 'Imported when saved plans were introduced'
--   from public.plans where is_current
--    and not exists (select 1 from public.saved_plans sp where sp.source_plan_id = plans.id);
