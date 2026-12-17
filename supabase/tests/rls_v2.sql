-- v2 security tests: pantry, favourites, skips, cooked days, recipe approval, super admin.
-- Everything is rolled back. Any 'YES - FAIL' is a failure.
begin;
insert into auth.users (id, email, aud, role, instance_id) values
 ('00000000-0000-0000-0000-0000000000a1','a1@test.dev','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-0000000000b1','b1@test.dev','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-0000000000c1','c1@test.dev','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-0000000000d1','sa@test.dev','authenticated','authenticated','00000000-0000-0000-0000-000000000000');
insert into public.platform_admins values ('00000000-0000-0000-0000-0000000000d1');
create temp table r (k text, v text) on commit drop; grant all on r to authenticated;
set local role authenticated;
-- A owns family A and invites C as a user; B owns family B
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);
insert into r select 'famA', public.create_family('Family A')::text;
insert into r select 'token', token from public.create_invite((select v::uuid from r where k='famA'), 'c1@test.dev', 'user');
insert into r select 'dinerA1', id::text from public.diners where family_id = (select v::uuid from r where k='famA') order by sort limit 1;
insert into r select 'dinerA2', id::text from public.diners where family_id = (select v::uuid from r where k='famA') order by sort offset 1 limit 1;
insert into public.pantry_items (family_id, name, unit, qty) values ((select v::uuid from r where k='famA'), 'rice', 'g', 1000);
insert into public.dishes (id, scope, family_id, owner_user_id, visibility, name, type, goes, ingredients) values ('fam_test_1','family',(select v::uuid from r where k='famA'),'00000000-0000-0000-0000-0000000000a1','family','Amma''s rasam','l','R','[{"n":"tomato","q":50,"u":"g"}]');
select public.submit_dish('fam_test_1'); insert into r values ('A submitted recipe','ok');
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}',true);
insert into r select 'famB', public.create_family('Family B')::text;
insert into r select 'B sees A pantry (expect 0)', count(*)::text from public.pantry_items where family_id = (select v::uuid from r where k='famA');
do $$ begin insert into public.pantry_items (family_id, name, unit, qty) values ((select v::uuid from r where k='famA'), 'x', 'g', 1); insert into r values ('B wrote A pantry','YES - FAIL');
exception when others then insert into r values ('B wrote A pantry','blocked'); end $$;
do $$ begin perform public.mark_cooked((select v::uuid from r where k='famA'), '2026-12-21', '[]'); insert into r values ('B cooked A day','YES - FAIL');
exception when others then insert into r values ('B cooked A day','blocked'); end $$;
do $$ begin insert into public.favourites (family_id, diner_id, dish_id) values ((select v::uuid from r where k='famA'), (select v::uuid from r where k='dinerA1'), 'l_rajma'); insert into r values ('B wrote A favourite','YES - FAIL');
exception when others then insert into r values ('B wrote A favourite','blocked'); end $$;
insert into r select 'B sees pending submissions (expect 0)', count(*)::text from public.dishes where submission_status = 'pending';
do $$ begin perform public.review_dish('fam_test_1', true, null); insert into r values ('B approved recipe','YES - FAIL');
exception when others then insert into r values ('B approved recipe','blocked'); end $$;
do $$ begin perform public.platform_stats(); insert into r values ('B read platform stats','YES - FAIL');
exception when others then insert into r values ('B read platform stats','blocked'); end $$;
do $$ begin update public.feature_flags set value = 'true' where key = 'community'; if found then insert into r values ('B changed a flag','YES - FAIL'); else insert into r values ('B changed a flag','blocked'); end if; end $$;
-- C joins A as a plain user
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}',true);
select public.accept_invite((select v from r where k='token'));
select public.claim_diner((select v::uuid from r where k='famA'), (select v::uuid from r where k='dinerA2')); insert into r values ('C linked self to diner 2','ok');
do $$ begin perform public.claim_diner((select v::uuid from r where k='famA'), (select v::uuid from r where k='dinerA2')); insert into r values ('C relinks same (allowed)','ok');
exception when others then insert into r values ('C relinks same (allowed)','YES - FAIL'); end $$;
insert into public.skips (family_id, diner_id, day, slot) values ((select v::uuid from r where k='famA'), (select v::uuid from r where k='dinerA2'), '2026-12-22', 'lunch'); insert into r values ('C skipped own lunch','ok');
do $$ begin insert into public.skips (family_id, diner_id, day, slot) values ((select v::uuid from r where k='famA'), (select v::uuid from r where k='dinerA1'), '2026-12-22', 'lunch'); insert into r values ('C skipped for someone else','YES - FAIL');
exception when others then insert into r values ('C skipped for someone else','blocked'); end $$;
insert into public.favourites (family_id, diner_id, dish_id) values ((select v::uuid from r where k='famA'), (select v::uuid from r where k='dinerA2'), 'l_rajma'); insert into r values ('C favourited for self','ok');
do $$ begin update public.diners set portion_weight = 2 where id = (select v::uuid from r where k='dinerA2'); if found then insert into r values ('C edited diner directly','YES - FAIL'); else insert into r values ('C edited diner directly','blocked'); end if; end $$;
select public.mark_cooked((select v::uuid from r where k='famA'), '2026-12-22', '[{"n":"Rice","u":"g","q":300}]');
insert into r select 'pantry after cooking (expect 700)', qty::text from public.pantry_items where name = 'rice' and family_id = (select v::uuid from r where k='famA');
do $$ begin perform public.mark_cooked((select v::uuid from r where k='famA'), '2026-12-22', '[{"n":"rice","u":"g","q":300}]'); insert into r values ('cook same day twice','YES - FAIL');
exception when others then insert into r values ('cook same day twice','blocked'); end $$;
select public.unmark_cooked((select v::uuid from r where k='famA'), '2026-12-22');
insert into r select 'pantry after undo (expect 1000)', qty::text from public.pantry_items where name = 'rice' and family_id = (select v::uuid from r where k='famA');
-- A (admin) can mark for anyone
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);
insert into public.skips (family_id, diner_id, day, slot) values ((select v::uuid from r where k='famA'), (select v::uuid from r where k='dinerA2'), '2026-12-23', 'all'); insert into r values ('admin skipped for C','ok');
-- super admin reviews
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}',true);
insert into r select 'SA sees pending (expect 1)', count(*)::text from public.dishes where submission_status = 'pending';
insert into r select 'SA sees A pantry (expect 0)', count(*)::text from public.pantry_items where family_id = (select v::uuid from r where k='famA');
insert into r select 'approved id', public.review_dish('fam_test_1', true, 'Lovely');
insert into r select 'new global recipe (expect 1)', count(*)::text from public.dishes where scope = 'global' and origin_id = 'fam_test_1';
insert into r select 'stats families', (public.platform_stats()->>'families');
do $$ begin raise exception 'RESULTS %', (select json_agg(json_build_object(k, v)) from r where k not in ('famA','famB','token','dinerA1','dinerA2')); end $$;
rollback;
