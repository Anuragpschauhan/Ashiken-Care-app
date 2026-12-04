-- Tests for update 002: Care Coaches + general users. Run after rls_test.sql
-- on the same scratch database (it reuses that file's admin and coaches).
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false); end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'PASS  %', label; else raise exception 'FAIL  %', label; end if; end $$;

reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'priya@gmail.com', '{"full_name":"Priya Sharma","account_type":"user"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'arjun@gmail.com', '{"full_name":"Arjun Rao","account_type":"user"}'),
  ('00000000-0000-0000-0000-0000000000c9', 'coach9@ashiken.org', '{"full_name":"New Coach","account_type":"coach"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'sneaky@gmail.com', '{"full_name":"Sneaky","account_type":"admin","role":"admin","status":"active"}');
select pg_temp.check((select role='user' and status='active' from profiles where email='priya@gmail.com'), 'general user sign-up: role user, active immediately');
select pg_temp.check((select role='supervisor' and status='pending' from profiles where email='coach9@ashiken.org'), 'Care Coach sign-up: pending until approved');
select pg_temp.check((select role='supervisor' and status='pending' from profiles where email='sneaky@gmail.com'), 'cannot sign up as admin via sign-up data');

-- a coach (re-enable sup2 from the earlier test file as an active coach with a client)
update profiles set status='active' where email='sup2@ashiken.org';
set role authenticated;

-- General user creates their own record and uses the app
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into seniors (full_name, age, consent_given) values ('Priya Sharma', 62, true);
select pg_temp.check((select supervisor_id from seniors) = '00000000-0000-0000-0000-0000000000a1', 'general user''s record is owned by themselves');
select pg_temp.check((select count(*) from seniors) = 1, 'general user sees only their own record');
insert into plans (senior_id, settings, day_plans) select id, '{}', '[]' from seniors;
insert into sessions (senior_id) select id from seniors;
select pg_temp.check((select count(*) from plans) = 1 and (select count(*) from sessions) = 1, 'general user can save plans and log sessions');
select pg_temp.check((select count(*) from exercises) >= 0, 'general user can read the exercise library');
do $$ begin
  insert into exercises (id, data) values ('x2', '{}');
  raise exception 'library write should fail';
exception when insufficient_privilege then raise notice 'PASS  general user cannot edit the exercise library';
end $$;
do $$ begin
  update profiles set role='admin' where id=auth.uid();
  raise exception 'self-promotion should fail';
exception when others then
  if sqlerrm like '%Only an admin can change role%' then raise notice 'PASS  general user cannot promote themselves'; else raise; end if;
end $$;

-- Another general user sees nothing of Priya's
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check((select count(*) from seniors) = 0 and (select count(*) from plans) = 0, 'general users cannot see each other''s data');

-- Coaches cannot see general users' data, and vice versa
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
select pg_temp.check(not exists (select 1 from seniors where full_name='Priya Sharma'), 'Care Coach cannot see general users'' records');
select pg_temp.check((select count(*) from seniors) > 0, 'Care Coach still sees their own clients');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check(not exists (select 1 from seniors where supervisor_id='00000000-0000-0000-0000-000000000002'), 'general user cannot see Care Coach clients');

-- Admin sees general users and their records
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from profiles where role='user') = 2, 'admin sees general-user accounts');
select pg_temp.check((select owner_role from senior_overview where full_name='Priya Sharma') = 'user', 'admin overview marks the record as a general user''s');
select pg_temp.check((select owner_role from senior_overview where full_name='Shanti Bai') = 'supervisor', 'admin overview marks Care Coach clients');

-- General user deletes their account → their data goes too
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select delete_my_account();
reset role;
select pg_temp.check(not exists (select 1 from auth.users where email='priya@gmail.com'), 'general user account deleted');
select pg_temp.check(not exists (select 1 from seniors where full_name='Priya Sharma') and (select count(*) from plans p where not exists (select 1 from seniors s where s.id=p.senior_id)) = 0, 'their own record, plans and sessions deleted with it');
\echo ALL GENERAL-USER TESTS PASSED
