-- Access-rule tests for saved plans (run after supabase_stub.sql + schema.sql).
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false); end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'PASS  %', label; else raise exception 'FAIL  %', label; end if; end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000005a0', 'admin3@ashiken.org', '{"full_name":"Asha Admin"}'),
  ('00000000-0000-0000-0000-0000000005c1', 'coach1@ashiken.org', '{"full_name":"Sunita Coach"}'),
  ('00000000-0000-0000-0000-0000000005c2', 'coach2@ashiken.org', '{"full_name":"Ravi Coach"}'),
  ('00000000-0000-0000-0000-0000000005b1', 'user1@example.com', '{"full_name":"Geeta User","account_type":"user"}');
update profiles set role='admin', status='active' where email='admin3@ashiken.org';
update profiles set status='active' where email in ('coach1@ashiken.org','coach2@ashiken.org');

set role authenticated;

-- Coach 1: senior + draft + two saved plans
select pg_temp.as_user('00000000-0000-0000-0000-0000000005c1');
insert into seniors (full_name, consent_given) values ('Savitri Test', true);
insert into plans (senior_id, settings, day_plans) select id, '{"level":"Beginner"}', '[{"main":[]}]' from seniors where full_name='Savitri Test';
select pg_temp.check((select count(*) from saved_plans) = 0, 'generating a draft does not create a saved plan');
insert into saved_plans (senior_id, source_plan_id, settings, day_plans, note, saved_by, saved_at)
  select senior_id, id, settings, day_plans, 'first', '00000000-0000-0000-0000-0000000005c2', '2000-01-01' from plans;
insert into saved_plans (senior_id, source_plan_id, settings, day_plans)
  select senior_id, id, settings, day_plans from plans;
select pg_temp.check((select count(*) from saved_plans) = 2, 'coach saves plans for own senior — each save is a new dated entry');
select pg_temp.check((select bool_and(saved_by = '00000000-0000-0000-0000-0000000005c1' and saved_by_name = 'Sunita Coach') from saved_plans),
  'saved_by / name stamped by the database (cannot be faked)');
select pg_temp.check((select bool_and(saved_at > now() - interval '1 minute') from saved_plans), 'saved_at stamped by the database (cannot be back-dated)');
update saved_plans set note = 'edited';
select pg_temp.check((select count(*) from saved_plans where note = 'edited') = 0, 'saved plans cannot be edited');
delete from saved_plans;
select pg_temp.check((select count(*) from saved_plans) = 2, 'Care Coach cannot delete a saved plan');

-- Coach 2 sees nothing and can't write into coach 1's senior
reset role;
select set_config('test.savitri', id::text, false) from seniors where full_name='Savitri Test';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000005c2');
select pg_temp.check((select count(*) from saved_plans) = 0, 'another Care Coach cannot see them');
do $$ begin
  insert into saved_plans (senior_id, settings, day_plans) values (current_setting('test.savitri')::uuid, '{}', '[]');
  raise exception 'cross-coach save should have failed';
exception when insufficient_privilege then raise notice 'PASS  another Care Coach cannot save a plan for someone else''s senior';
end $$;

-- General user: own record only
select pg_temp.as_user('00000000-0000-0000-0000-0000000005b1');
insert into seniors (full_name, consent_given) values ('Geeta User', true);
insert into saved_plans (senior_id, settings, day_plans) select id, '{}', '[]' from seniors;
select pg_temp.check((select count(*) from saved_plans) = 1, 'general user sees only their own saved plan');

-- Admin: sees all, overview counts, can delete
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a0');
select pg_temp.check((select count(*) from saved_plans) = 3, 'admin sees every saved plan');
select pg_temp.check((select saved_plans_count from senior_overview where full_name='Savitri Test') = 2
  and (select last_saved_at from senior_overview where full_name='Savitri Test') is not null, 'overview shows saved plan count and last saved date');
delete from saved_plans where note = 'first';
select pg_temp.check((select count(*) from saved_plans) = 2, 'admin can delete a saved plan');

-- Coach 1 deletes account → saved plans kept, name kept
select pg_temp.as_user('00000000-0000-0000-0000-0000000005c1');
select delete_my_account();
reset role;
select pg_temp.check((select count(*) from saved_plans s join seniors x on x.id = s.senior_id where x.full_name='Savitri Test') = 1
  and (select saved_by_name from saved_plans s join seniors x on x.id = s.senior_id where x.full_name='Savitri Test') = 'Sunita Coach',
  'Care Coach account deletion keeps the senior''s saved plans and who saved them');

-- General user deletes account → their saved plans are deleted too
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000005b1');
select delete_my_account();
reset role;
select pg_temp.check((select count(*) from saved_plans) = 1, 'general user account deletion removes their saved plans');
\echo ALL SAVED-PLAN TESTS PASSED
