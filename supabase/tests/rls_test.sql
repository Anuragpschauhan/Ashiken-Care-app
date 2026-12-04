-- Access-rule tests. Each block impersonates a user the way Supabase does
-- (role authenticated + JWT sub), then checks what they can see/do.
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false); end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'PASS  %', label; else raise exception 'FAIL  %', label; end if; end $$;

-- Users sign up (trigger creates pending profiles)
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@ashiken.org', '{"full_name":"Asha Admin"}'),
  ('00000000-0000-0000-0000-000000000001', 'sup1@ashiken.org',  '{"full_name":"Sunita Supervisor"}'),
  ('00000000-0000-0000-0000-000000000002', 'sup2@ashiken.org',  '{"full_name":"Ravi Supervisor"}'),
  ('00000000-0000-0000-0000-000000000003', 'new@ashiken.org',   '{"full_name":"Pending Person"}');
select pg_temp.check((select count(*) from profiles where status='pending') = 4, 'sign-up creates pending supervisor profiles');
update profiles set role='admin', status='active' where email='admin@ashiken.org';  -- the one-time SQL bootstrap

set role authenticated;

-- Admin approves two supervisors
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update profiles set status='active', approved_at=now() where email in ('sup1@ashiken.org','sup2@ashiken.org');
select pg_temp.check((select count(*) from profiles where status='active') = 3, 'admin can approve supervisors');

-- Supervisor 1 adds two seniors, supervisor 2 adds one
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
insert into seniors (full_name, age, consent_given) values ('Kamla Devi', 72, true), ('Mohan Lal', 78, true);
-- even if sup1 tries to assign to sup2 on insert, it is forced to themselves
insert into seniors (full_name, supervisor_id) values ('Sneaky Insert', '00000000-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) from seniors) = 3, 'supervisor 1 sees exactly their own 3 seniors');
select pg_temp.check((select bool_and(consent_at is not null) from seniors where consent_given), 'consent time stamped automatically');
insert into plans (senior_id, settings, day_plans) select id, '{}', '[]' from seniors where full_name='Kamla Devi';
insert into plans (senior_id, settings, day_plans) select id, '{}', '[]' from seniors where full_name='Kamla Devi';
select pg_temp.check((select count(*) from plans where is_current) = 1 and (select count(*) from plans)=2, 'new plan retires the previous one (history kept)');
insert into sessions (senior_id, day_index) select id, 0 from seniors where full_name='Kamla Devi';

select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
insert into seniors (full_name, age) values ('Shanti Bai', 81);
select pg_temp.check((select count(*) from seniors) = 1, 'supervisor 2 sees only their 1 senior');
select pg_temp.check((select count(*) from plans) = 0 and (select count(*) from sessions) = 0, 'supervisor 2 cannot see supervisor 1''s plans or sessions');
select pg_temp.check((select count(*) from profiles) = 1, 'supervisor sees only their own profile');
update seniors set notes='hacked' where full_name='Kamla Devi';
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select pg_temp.check((select notes from seniors where full_name='Kamla Devi') is null, 'supervisor 2 cannot edit supervisor 1''s senior');

-- Supervisor 2 cannot write a session/plan for supervisor 1's senior, even knowing its id
reset role;
select set_config('test.kamla_id', id::text, false) from seniors where full_name='Kamla Devi';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
do $$ begin
  insert into sessions (senior_id) values (current_setting('test.kamla_id')::uuid);
  raise exception 'cross-supervisor session insert should have failed';
exception when insufficient_privilege then raise notice 'PASS  supervisor 2 cannot log a session for supervisor 1''s senior';
end $$;
insert into sessions (senior_id) values ((select id from public.seniors where full_name='Shanti Bai'));
select pg_temp.check((select count(*) from sessions) = 1, 'supervisor 2 logs sessions for own senior');

-- Supervisor 1 cannot reassign or promote themselves
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
do $$ begin
  update seniors set supervisor_id='00000000-0000-0000-0000-000000000002' where full_name='Mohan Lal';
  raise exception 'reassign should have failed';
exception when others then
  if sqlerrm like '%Only an admin can reassign%' then raise notice 'PASS  supervisor cannot reassign a senior';
  else raise; end if;
end $$;
do $$ begin
  update profiles set role='admin' where id=auth.uid();
  raise exception 'self-promotion should have failed';
exception when others then
  if sqlerrm like '%Only an admin can change role%' then raise notice 'PASS  supervisor cannot promote themselves';
  else raise; end if;
end $$;
select pg_temp.check((select count(*) from exercises) = 0, 'library readable (empty so far)');
do $$ begin
  insert into exercises (id, data) values ('x', '{}');
  raise exception 'library write should have failed';
exception when insufficient_privilege then raise notice 'PASS  supervisor cannot edit the exercise library';
end $$;

-- Pending user sees nothing and cannot add seniors
select pg_temp.as_user('00000000-0000-0000-0000-000000000003');
select pg_temp.check((select count(*) from seniors) = 0, 'pending account sees no seniors');
do $$ begin
  insert into seniors (full_name) values ('x');
  raise exception 'pending insert should have failed';
exception when insufficient_privilege then raise notice 'PASS  pending account cannot add seniors';
end $$;

-- Admin sees everything, reassigns, edits library, reads overview
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from seniors) = 4, 'admin sees all 4 seniors');
select pg_temp.check((select count(*) from plans) = 2 and (select count(*) from sessions) = 2, 'admin sees all plans and sessions');
update seniors set supervisor_id='00000000-0000-0000-0000-000000000002' where full_name='Sneaky Insert';
select pg_temp.check((select supervisor_name from senior_overview where full_name='Sneaky Insert') = 'Ravi Supervisor', 'admin can reassign; overview shows new supervisor');
select pg_temp.check((select sessions_done from senior_overview where full_name='Kamla Devi') = 1, 'overview counts sessions');
insert into exercises (id, data) values ('standing-squat', '{"name":"Standing Squat"}');
select pg_temp.check((select count(*) from exercises) = 1, 'admin can edit the exercise library');

-- Supervisor 2 now sees the reassigned senior
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) from seniors) = 2, 'reassigned senior now visible to supervisor 2');
select pg_temp.check((select count(*) from senior_overview) = 2, 'overview view also respects access rules');

-- Disabled supervisor loses access immediately
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update profiles set status='disabled' where email='sup2@ashiken.org';
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) from seniors) = 0, 'disabled supervisor sees nothing');

-- Account deletion: supervisor 1 deletes own account; seniors become unassigned, not deleted
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select delete_my_account();
reset role;
select pg_temp.check((select count(*) from auth.users where email='sup1@ashiken.org') = 0, 'delete_my_account removes the login');
select pg_temp.check((select count(*) from seniors where supervisor_id is null) = 2 and (select count(*) from seniors) = 4, 'their seniors are kept, unassigned for admin to reassign');
\echo ALL RLS TESTS PASSED
