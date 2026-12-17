-- Family isolation and role tests (PRD 13: accounts acceptance tests 1, 2, 3, 5).
-- Run in the SQL editor or with `psql -f`. Everything is rolled back.
-- Every row in the final result should read 'blocked', 'ok', '0', a uuid, or 'conflict: version_conflict'. Any 'YES - FAIL' is a failure.
begin;
insert into auth.users (id, email, aud, role, instance_id) values
 ('00000000-0000-0000-0000-00000000000a','a@test.dev','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-00000000000b','b@test.dev','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-00000000000c','c@test.dev','authenticated','authenticated','00000000-0000-0000-0000-000000000000');
create temp table r (k text, v text) on commit drop;
grant all on r to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r select 'famA', public.create_family('Family A')::text;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}',true);
insert into r select 'famB', public.create_family('Family B')::text;
insert into r select 'B sees families (expect 1)', count(*)::text from public.families;
insert into r select 'B sees A settings (expect 0)', count(*)::text from public.family_settings where family_id = (select v::uuid from r where k='famA');
insert into r select 'B sees global dishes', count(*)::text from public.dishes where scope='global';
do $$ begin
  insert into public.week_ticks (family_id, week_start, kind, key) values ((select v::uuid from r where k='famA'), '2026-12-21','have','x');
  insert into r values ('B wrote A tick','YES - FAIL');
exception when others then insert into r values ('B wrote A tick','blocked'); end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
insert into r select 'token', token from public.create_invite((select v::uuid from r where k='famA'), 'c@test.dev', 'user');
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}',true);
insert into r select 'C joined', public.accept_invite((select v from r where k='token'))::text;
do $$ begin perform public.accept_invite((select v from r where k='token')); insert into r values ('reuse token','YES - FAIL');
exception when others then insert into r values ('reuse token','blocked'); end $$;
do $$ begin
  insert into public.weeks (family_id, week_start, status, plan) values ((select v::uuid from r where k='famA'), '2026-12-21','saved','[]');
  insert into r values ('user saved week','YES - FAIL');
exception when others then insert into r values ('user saved week','blocked'); end $$;
insert into public.weeks (family_id, week_start, status, plan) values ((select v::uuid from r where k='famA'), '2026-12-21','draft','[]');
insert into r values ('user drafted week','ok');
with u as (update public.family_settings set treat_cap = 5 where family_id = (select v::uuid from r where k='famA') returning 1) insert into r select 'user settings rows changed (expect 0)', count(*)::text from u;
do $$ begin perform public.create_invite((select v::uuid from r where k='famA'), 'x@test.dev', 'user'); insert into r values ('user invited','YES - FAIL');
exception when others then insert into r values ('user invited','blocked'); end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
do $$ begin perform public.set_member_role((select v::uuid from r where k='famA'), '00000000-0000-0000-0000-00000000000a', 'user'); insert into r values ('demote primary','YES - FAIL');
exception when others then insert into r values ('demote primary','blocked'); end $$;
insert into r select 'A save week via rpc', (public.upsert_week((select v::uuid from r where k='famA'), '2026-12-21','saved','[{"bf":"bf_idli","lunch":{"main":"l_rajma"}}]','[]',0,0,1)).status;
do $$ begin perform public.upsert_week((select v::uuid from r where k='famA'), '2026-12-21','draft','[]','[]',0,0,1); insert into r values ('stale version','YES - FAIL');
exception when others then insert into r values ('stale version', 'conflict: ' || sqlerrm); end $$;
reset role;
select k, case when k='token' then '(hidden)' else v end as v from r;
rollback;
