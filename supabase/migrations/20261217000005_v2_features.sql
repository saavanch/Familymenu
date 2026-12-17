-- v2: photos, cuisine, super admin, recipe approval, pantry, per-person favourites and skips, cooked log.

-- ---------- super admin (platform operator) ----------
create table public.platform_admins (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
alter table public.platform_admins enable row level security;
create or replace function public.is_super_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid())) $$;
create policy "super admins read admins" on public.platform_admins for select to authenticated using (public.is_super_admin() or user_id = (select auth.uid()));

-- ---------- dishes: cuisine, photo, submission for the shared library ----------
alter table public.dishes
  add column cuisine text not null default '',
  add column photo_url text,
  add column photo_status text not null default 'none' check (photo_status in ('none','queued','working','ready','failed')),
  add column submission_status text not null default 'none' check (submission_status in ('none','pending','approved','rejected')),
  add column submitted_at timestamptz,
  add column review_note text,
  add column reviewed_by uuid references auth.users(id) on delete set null,
  add column approved_dish_id text references public.dishes(id) on delete set null;
alter table public.starter_fruits add column photo_url text;
alter table public.starter_drinks add column photo_url text;
alter table public.fruits add column photo_url text;
alter table public.drinks add column photo_url text;

update public.dishes set cuisine = case
  when id in ('l_korichk','l_saar','l_bandi','l_bayala','l_koduvel','bf_neer','br_kori','br_kayada','sd_koveka','bf_kadambu','bf_skadambu','bf_jdosa') then 'Mangalorean'
  when id in ('bf_puttu','bf_idiyappam','bf_appam','br_aapam','bf_tapioca','l_kadala','l_parip','l_pulinkari','l_mango','sd_avial','sd_kootu','sd_varavu','bf_avil','s_avildry','s_avilcoco','bf_kadala','bf_chana','s_bananafry','l_fish','l_eggroast') then 'Kerala'
  when id in ('r_chkfried','r_eggfried','s_chilliidli','s_vegfried','ch_schez','s_maggi') then 'Indo-Chinese'
  when id in ('w_pizza','s_breadpizza','s_garlicbread','s_burger','bf_ftoast','bf_bread','bf_corn','bf_chksand','bf_omelette','s_cajun','bf_oats','s_cornflakes','ch_pizzas','s_popcorn','s_sweetcorn') then 'Continental'
  when id in ('s_panipuri','s_papdi','s_tikki','s_bhaji','l_bhaji','s_sookha','s_breadpak','ch_sweet','s_charmuri','s_mixture') then 'Street food'
  when 'sd' = any(tags) then 'South Indian'
  when 'nd' = any(tags) then 'North Indian'
  else 'Indian' end
where scope = 'global';

-- super admins can edit and add to the global library
create policy "super admins write global dishes" on public.dishes for all to authenticated
  using (scope = 'global' and public.is_super_admin()) with check (scope = 'global' and public.is_super_admin());
create policy "super admins read submissions" on public.dishes for select to authenticated using (public.is_super_admin() and submission_status <> 'none');

-- family submits one of its own recipes; the super admin approves into the shared library
create or replace function public.submit_dish(p_dish text) returns void language plpgsql security definer set search_path = '' as $$
declare d public.dishes; begin
  select * into d from public.dishes where id = p_dish;
  if d.id is null or d.scope <> 'family' or not (public.is_admin(d.family_id) or d.owner_user_id = (select auth.uid())) then raise exception 'not allowed'; end if;
  update public.dishes set submission_status = 'pending', submitted_at = now(), review_note = null where id = p_dish;
  insert into public.events (family_id, user_id, type, payload) values (d.family_id, (select auth.uid()), 'recipe.submitted', jsonb_build_object('dish', p_dish));
end $$;

create or replace function public.review_dish(p_dish text, p_approve boolean, p_note text default null) returns text language plpgsql security definer set search_path = '' as $$
declare d public.dishes; nid text; begin
  if not public.is_super_admin() then raise exception 'only the super admin can review recipes'; end if;
  select * into d from public.dishes where id = p_dish and submission_status = 'pending'; if d.id is null then raise exception 'nothing to review'; end if;
  if p_approve then
    nid := coalesce(d.approved_dish_id, 'g_' || replace(gen_random_uuid()::text, '-', ''));
    insert into public.dishes (id, scope, family_id, owner_user_id, origin_id, visibility, name, type, goes, protein, carbs, fibre, tags, chutneys, ingredients, prep, steps, cuisine, photo_url, photo_status, pack)
      values (nid, 'global', null, d.owner_user_id, d.id, 'public', d.name, d.type, d.goes, d.protein, d.carbs, d.fibre, d.tags, d.chutneys, d.ingredients, d.prep, d.steps, d.cuisine, d.photo_url, case when d.photo_url is null then 'none' else 'ready' end, 'community')
      on conflict (id) do update set name = excluded.name, type = excluded.type, goes = excluded.goes, protein = excluded.protein, carbs = excluded.carbs, fibre = excluded.fibre, tags = excluded.tags,
        chutneys = excluded.chutneys, ingredients = excluded.ingredients, prep = excluded.prep, steps = excluded.steps, cuisine = excluded.cuisine, photo_url = excluded.photo_url;
    update public.dishes set submission_status = 'approved', review_note = p_note, reviewed_by = (select auth.uid()), approved_dish_id = nid where id = p_dish;
  else
    update public.dishes set submission_status = 'rejected', review_note = p_note, reviewed_by = (select auth.uid()) where id = p_dish;
  end if;
  insert into public.events (family_id, user_id, type, payload) values (d.family_id, (select auth.uid()), case when p_approve then 'recipe.approved' else 'recipe.rejected' end, jsonb_build_object('dish', p_dish, 'note', p_note));
  return nid;
end $$;

-- super admin overview (no private family content beyond counts)
create or replace function public.platform_stats() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object('families', (select count(*) from public.families), 'users', (select count(*) from public.profiles),
    'weeks_saved', (select count(*) from public.weeks where status = 'saved'), 'pending_recipes', (select count(*) from public.dishes where submission_status = 'pending'),
    'global_dishes', (select count(*) from public.dishes where scope = 'global'), 'photos_ready', (select count(*) from public.dishes where scope = 'global' and photo_status = 'ready'));
end $$;
create or replace function public.platform_families() returns table (id uuid, name text, members bigint, created_at timestamptz, last_week date) language sql stable security definer set search_path = '' as $$
  select f.id, f.name, (select count(*) from public.memberships m where m.family_id = f.id), f.created_at, (select max(week_start) from public.weeks w where w.family_id = f.id)
  from public.families f where public.is_super_admin() order by f.created_at desc $$;
create policy "super admins write flags" on public.feature_flags for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- ---------- photo jobs ----------
create table public.photo_jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('dish','fruit','drink')),
  ref_id text not null,
  family_id uuid references public.families(id) on delete cascade,
  name text not null,
  reference_path text,
  status text not null default 'queued' check (status in ('queued','working','ready','failed')),
  photo_url text,
  thumb text,
  error text,
  requested_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.photo_jobs (status, created_at);
create trigger touch before update on public.photo_jobs for each row execute function public.touch_updated_at();
alter table public.photo_jobs enable row level security;
create policy "members and super admins read photo jobs" on public.photo_jobs for select to authenticated using ((family_id is not null and public.is_member(family_id)) or public.is_super_admin());

-- storage: public photos (written by the server), private uploads (reference photos, recipe scans)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos', 'photos', true, 5242880, array['image/png','image/webp','image/jpeg']),
  ('uploads', 'uploads', false, 10485760, array['image/png','image/webp','image/jpeg','image/heic'])
on conflict (id) do nothing;
create policy "members upload to their family folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "members read their family uploads" on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ---------- pantry ----------
create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  unit text not null check (unit in ('g','ml','pc','tsp')),
  qty numeric not null default 0 check (qty >= 0),
  low_at numeric not null default 0,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (family_id, name, unit)
);
create trigger touch before update on public.pantry_items for each row execute function public.touch_updated_at();
alter table public.pantry_items enable row level security;
create policy "members manage pantry" on public.pantry_items for all to authenticated using (public.is_member(family_id)) with check (public.is_member(family_id));

-- a day marked as cooked deducts its ingredients from the pantry once
create table public.cooked_days (
  family_id uuid not null references public.families(id) on delete cascade,
  day date not null,
  deductions jsonb not null default '[]',
  cooked_by uuid references auth.users(id) on delete set null,
  at timestamptz not null default now(),
  primary key (family_id, day)
);
alter table public.cooked_days enable row level security;
create policy "members read cooked days" on public.cooked_days for select to authenticated using (public.is_member(family_id));
create or replace function public.mark_cooked(p_family uuid, p_day date, p_items jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare it jsonb; begin
  if not public.is_member(p_family) then raise exception 'not allowed'; end if;
  insert into public.cooked_days (family_id, day, deductions, cooked_by) values (p_family, p_day, p_items, (select auth.uid()));
  for it in select * from jsonb_array_elements(p_items) loop
    update public.pantry_items set qty = greatest(0, qty - (it->>'q')::numeric), updated_by = (select auth.uid())
      where family_id = p_family and lower(name) = lower(it->>'n') and unit = it->>'u';
  end loop;
exception when unique_violation then raise exception 'this day is already marked as cooked';
end $$;
create or replace function public.unmark_cooked(p_family uuid, p_day date) returns void language plpgsql security definer set search_path = '' as $$
declare d jsonb; it jsonb; begin
  if not public.is_member(p_family) then raise exception 'not allowed'; end if;
  delete from public.cooked_days where family_id = p_family and day = p_day returning deductions into d;
  for it in select * from jsonb_array_elements(coalesce(d, '[]')) loop
    update public.pantry_items set qty = qty + (it->>'q')::numeric where family_id = p_family and lower(name) = lower(it->>'n') and unit = it->>'u';
  end loop;
end $$;

-- ---------- people: diners linked to members, favourites, skips ----------
alter table public.diners add column user_id uuid references auth.users(id) on delete set null;
create unique index diners_family_user on public.diners (family_id, user_id) where user_id is not null;
-- a member may link themselves to one diner profile; admins can link anyone
create policy "members claim their own diner" on public.diners for update to authenticated
  using (public.is_member(family_id) and (user_id is null or user_id = (select auth.uid())))
  with check (public.is_member(family_id) and user_id = (select auth.uid()));

create table public.favourites (
  family_id uuid not null references public.families(id) on delete cascade,
  diner_id uuid not null references public.diners(id) on delete cascade,
  dish_id text not null references public.dishes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (diner_id, dish_id)
);
alter table public.favourites enable row level security;
create policy "members read favourites" on public.favourites for select to authenticated using (public.is_member(family_id));
create policy "own or admin writes favourites" on public.favourites for all to authenticated
  using (public.is_admin(family_id) or exists (select 1 from public.diners d where d.id = diner_id and d.user_id = (select auth.uid())))
  with check (public.is_member(family_id) and (public.is_admin(family_id) or exists (select 1 from public.diners d where d.id = diner_id and d.user_id = (select auth.uid()))));

create table public.skips (
  family_id uuid not null references public.families(id) on delete cascade,
  diner_id uuid not null references public.diners(id) on delete cascade,
  day date not null,
  slot text not null check (slot in ('drink','bf','fruit','lunch','snack','dinner','all')),
  marked_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (diner_id, day, slot)
);
alter table public.skips enable row level security;
create policy "members read skips" on public.skips for select to authenticated using (public.is_member(family_id));
create policy "own or admin writes skips" on public.skips for all to authenticated
  using (public.is_admin(family_id) or exists (select 1 from public.diners d where d.id = diner_id and d.user_id = (select auth.uid())))
  with check (public.is_member(family_id) and (public.is_admin(family_id) or exists (select 1 from public.diners d where d.id = diner_id and d.user_id = (select auth.uid()))));

-- grants and realtime
revoke execute on function public.is_super_admin(), public.submit_dish(text), public.review_dish(text, boolean, text), public.platform_stats(), public.platform_families(),
  public.mark_cooked(uuid, date, jsonb), public.unmark_cooked(uuid, date) from anon, public;
grant execute on function public.is_super_admin(), public.submit_dish(text), public.review_dish(text, boolean, text), public.platform_stats(), public.platform_families(),
  public.mark_cooked(uuid, date, jsonb), public.unmark_cooked(uuid, date) to authenticated;
alter publication supabase_realtime add table public.pantry_items, public.favourites, public.skips, public.cooked_days, public.photo_jobs;
