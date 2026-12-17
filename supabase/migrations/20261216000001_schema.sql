-- Family Menu: schema, row-level security and RPCs
create extension if not exists pgcrypto with schema extensions;

-- ---------- helpers ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  timezone text not null default 'Asia/Kolkata',
  locale text not null default 'en',
  display_alias text,
  primary_admin_id uuid not null references auth.users(id),
  referred_by_family_id uuid references public.families(id) on delete set null,
  referral_code text unique not null default encode(extensions.gen_random_bytes(6), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  role text not null check (role in ('admin','user')),
  status text not null default 'active' check (status in ('active','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, family_id)
);
create index on public.memberships (family_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin','user')),
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.invitations (family_id);

create table public.diners (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  label text not null check (char_length(label) <= 40),
  age int not null check (age between 0 and 120),
  is_adult boolean not null default true,
  portion_weight numeric(4,2) not null check (portion_weight between 0 and 3),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.diners (family_id);

create table public.family_settings (
  family_id uuid primary key references public.families(id) on delete cascade,
  dinner_share numeric(3,2) not null default 0.5 check (dinner_share between 0 and 1),
  treat_cap int not null default 2 check (treat_cap between 0 and 7),
  anchors jsonb not null default '{"chicken":[0,2],"paneer":[1,3],"sprouts":[1,3,4]}',
  start_rice boolean not null default true,
  targets jsonb not null default '{"protein":55,"carbs":240,"fibre":28}',
  recency_window_days int not null default 28 check (recency_window_days between 7 and 90),
  history_weeks int not null default 10 check (history_weeks between 1 and 26),
  reminder jsonb not null default '{"day":"Saturday","time":"09:00"}',
  allow_user_sharing boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.dishes (
  id text primary key default 'u_' || replace(gen_random_uuid()::text, '-', ''),
  scope text not null default 'family' check (scope in ('global','family','community')),
  family_id uuid references public.families(id) on delete cascade,
  owner_user_id uuid references auth.users(id) on delete set null,
  origin_id text references public.dishes(id) on delete set null,
  visibility text not null default 'family' check (visibility in ('private','family','public')),
  name text not null check (char_length(name) between 1 and 60),
  type text not null check (type in ('b','l','w','s','sd','r','br','c')),
  goes text not null default '' check (goes in ('','R','T','E','S','solo')),
  protein numeric(5,1) not null default 0,
  carbs numeric(5,1) not null default 0,
  fibre numeric(5,1) not null default 0,
  tags text[] not null default '{}',
  chutneys text[] not null default '{}',
  ingredients jsonb not null default '[]',
  prep jsonb not null default '[]',
  steps jsonb not null default '[]',
  needs_check boolean not null default false,
  pack text,
  version int not null default 1,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((scope = 'global') = (family_id is null))
);
create index on public.dishes (family_id);
create unique index dishes_family_origin on public.dishes (family_id, origin_id) where scope = 'family' and origin_id is not null;

create table public.dish_state (
  family_id uuid not null references public.families(id) on delete cascade,
  dish_id text not null references public.dishes(id) on delete cascade,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (family_id, dish_id)
);

create table public.starter_fruits (id text primary key, name text not null, protein numeric, carbs numeric, fibre numeric, quantity numeric not null, unit text not null check (unit in ('pc','g')), sort int);
create table public.starter_drinks (id text primary key, name text not null, protein numeric, carbs numeric, fibre numeric, kid_ok boolean not null, gap text not null default '', ingredients jsonb not null default '[]', sort int);

create table public.fruits (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  starter_id text,
  name text not null check (char_length(name) between 1 and 40),
  protein numeric(5,1) not null default 0, carbs numeric(5,1) not null default 0, fibre numeric(5,1) not null default 0,
  quantity numeric not null default 1, unit text not null default 'pc' check (unit in ('pc','g')),
  enabled boolean not null default true, sort int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.fruits (family_id);

create table public.drinks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  starter_id text,
  name text not null check (char_length(name) between 1 and 40),
  protein numeric(5,1) not null default 0, carbs numeric(5,1) not null default 0, fibre numeric(5,1) not null default 0,
  kid_ok boolean not null default true, gap text not null default '' check (gap in ('','fibre','protein')),
  ingredients jsonb not null default '[]',
  enabled boolean not null default true, sort int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.drinks (family_id);

create table public.weeks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  status text not null default 'draft' check (status in ('draft','saved')),
  seed text not null default '',
  regen_count int not null default 0,
  swap_count int not null default 0,
  plan jsonb not null,
  locks jsonb not null default '[]',
  version int not null default 1,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, week_start)
);

-- Ticks are one row per item so two people shopping never overwrite each other (last write wins per item).
create table public.week_ticks (
  family_id uuid not null references public.families(id) on delete cascade,
  week_start date not null,
  kind text not null check (kind in ('have','done')),
  key text not null check (char_length(key) <= 300),
  checked boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (family_id, week_start, kind, key)
);

create table public.events (
  id bigint generated always as identity primary key,
  family_id uuid references public.families(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  type text not null,
  payload jsonb not null default '{}',
  at timestamptz not null default now()
);
create index on public.events (family_id, at);
create index on public.events (type, at);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  dish_id text not null references public.dishes(id) on delete cascade,
  family_display_name text not null,
  likes int not null default 0, saves int not null default 0, reports int not null default 0,
  status text not null default 'visible' check (status in ('visible','hidden','removed')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.feature_flags (
  key text not null,
  scope text not null check (scope in ('platform','family')),
  family_id uuid references public.families(id) on delete cascade,
  value jsonb not null default 'true',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique nulls not distinct (key, scope, family_id)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.reminder_log (family_id uuid not null references public.families(id) on delete cascade, week_start date not null, sent_at timestamptz not null default now(), primary key (family_id, week_start));

do $$ declare t text; begin
  foreach t in array array['profiles','families','memberships','invitations','diners','family_settings','dishes','dish_state','fruits','drinks','weeks','community_posts','feature_flags','push_subscriptions'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop; end $$;

-- ---------- membership helpers (security definer, used by policies) ----------
create or replace function public.is_member(fid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.family_id = fid and m.user_id = (select auth.uid()) and m.status = 'active') $$;
create or replace function public.is_admin(fid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.family_id = fid and m.user_id = (select auth.uid()) and m.status = 'active' and m.role = 'admin') $$;
revoke execute on function public.is_member(uuid), public.is_admin(uuid) from anon;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.diners enable row level security;
alter table public.family_settings enable row level security;
alter table public.dishes enable row level security;
alter table public.dish_state enable row level security;
alter table public.starter_fruits enable row level security;
alter table public.starter_drinks enable row level security;
alter table public.fruits enable row level security;
alter table public.drinks enable row level security;
alter table public.weeks enable row level security;
alter table public.week_ticks enable row level security;
alter table public.events enable row level security;
alter table public.community_posts enable row level security;
alter table public.feature_flags enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reminder_log enable row level security;

create policy "own or shared family profile" on public.profiles for select to authenticated using (
  id = (select auth.uid()) or exists (select 1 from public.memberships a join public.memberships b on a.family_id = b.family_id
    where a.user_id = (select auth.uid()) and b.user_id = profiles.id and a.status = 'active' and b.status = 'active'));
create policy "update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "members read family" on public.families for select to authenticated using (public.is_member(id));
create policy "admins update family" on public.families for update to authenticated using (public.is_admin(id))
  with check (public.is_admin(id));

create policy "members read memberships" on public.memberships for select to authenticated using (public.is_member(family_id) or user_id = (select auth.uid()));
create policy "admins read invites" on public.invitations for select to authenticated using (public.is_admin(family_id));

create policy "members read diners" on public.diners for select to authenticated using (public.is_member(family_id));
create policy "admins write diners" on public.diners for all to authenticated using (public.is_admin(family_id)) with check (public.is_admin(family_id));

create policy "members read settings" on public.family_settings for select to authenticated using (public.is_member(family_id));
create policy "admins update settings" on public.family_settings for update to authenticated using (public.is_admin(family_id)) with check (public.is_admin(family_id));

create policy "read global, own family or public community dishes" on public.dishes for select to authenticated using (
  scope = 'global' or (family_id is not null and public.is_member(family_id)) or (scope = 'community' and visibility = 'public'));
create policy "members add family dishes" on public.dishes for insert to authenticated with check (
  scope = 'family' and public.is_member(family_id) and owner_user_id = (select auth.uid()));
create policy "admins or owners edit family dishes" on public.dishes for update to authenticated using (
  scope = 'family' and (public.is_admin(family_id) or (owner_user_id = (select auth.uid()) and public.is_member(family_id))))
  with check (scope = 'family' and (public.is_admin(family_id) or (owner_user_id = (select auth.uid()) and public.is_member(family_id))));
create policy "admins or owners delete family dishes" on public.dishes for delete to authenticated using (
  scope = 'family' and (public.is_admin(family_id) or (owner_user_id = (select auth.uid()) and public.is_member(family_id))));

create policy "members read dish state" on public.dish_state for select to authenticated using (public.is_member(family_id));
create policy "admins write dish state" on public.dish_state for all to authenticated using (public.is_admin(family_id)) with check (public.is_admin(family_id));

create policy "anyone signed in reads starters" on public.starter_fruits for select to authenticated using (true);
create policy "anyone signed in reads starter drinks" on public.starter_drinks for select to authenticated using (true);

create policy "members read fruits" on public.fruits for select to authenticated using (public.is_member(family_id));
create policy "members add fruits" on public.fruits for insert to authenticated with check (public.is_member(family_id));
create policy "admins edit fruits" on public.fruits for update to authenticated using (public.is_admin(family_id)) with check (public.is_admin(family_id));
create policy "admins delete fruits" on public.fruits for delete to authenticated using (public.is_admin(family_id));
create policy "members read drinks" on public.drinks for select to authenticated using (public.is_member(family_id));
create policy "members add drinks" on public.drinks for insert to authenticated with check (public.is_member(family_id));
create policy "admins edit drinks" on public.drinks for update to authenticated using (public.is_admin(family_id)) with check (public.is_admin(family_id));
create policy "admins delete drinks" on public.drinks for delete to authenticated using (public.is_admin(family_id));

-- Weeks: everyone in the family can draft; only admins can save, or change a saved week.
create policy "members read weeks" on public.weeks for select to authenticated using (public.is_member(family_id));
create policy "members draft, admins save" on public.weeks for insert to authenticated with check (
  public.is_member(family_id) and (status = 'draft' or public.is_admin(family_id)));
create policy "members edit drafts, admins edit saved" on public.weeks for update to authenticated
  using (public.is_member(family_id) and (status = 'draft' or public.is_admin(family_id)))
  with check (public.is_member(family_id) and (status = 'draft' or public.is_admin(family_id)));
create policy "admins delete weeks" on public.weeks for delete to authenticated using (public.is_admin(family_id) or (status = 'draft' and public.is_member(family_id)));

create policy "members tick" on public.week_ticks for all to authenticated using (public.is_member(family_id)) with check (public.is_member(family_id));

create policy "members read events" on public.events for select to authenticated using (public.is_member(family_id));
create policy "members append events" on public.events for insert to authenticated with check (public.is_member(family_id) and user_id = (select auth.uid()) and type not like 'audit.%');

create policy "read platform or own family flags" on public.feature_flags for select to authenticated using (scope = 'platform' or public.is_member(family_id));
create policy "own push subscriptions" on public.push_subscriptions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_member(family_id));
-- community_posts and reminder_log: no client policies (v2 / server only).

-- ---------- triggers: new user profile, audit log, plan events ----------
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id, email, display_name) values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))) on conflict do nothing; return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.audit_membership() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.events (family_id, user_id, type, payload) values (coalesce(new.family_id, old.family_id), (select auth.uid()), 'audit.membership.' || lower(tg_op),
    jsonb_build_object('member', coalesce(new.user_id, old.user_id), 'old_role', old.role, 'new_role', new.role, 'old_status', old.status, 'new_status', new.status));
  return coalesce(new, old);
end $$;
create trigger audit after insert or update or delete on public.memberships for each row execute function public.audit_membership();

create or replace function public.log_week_saved() returns trigger language plpgsql security definer set search_path = '' as $$
declare d jsonb; begin
  if new.status = 'saved' and (tg_op = 'INSERT' or old.status is distinct from 'saved') then
    insert into public.events (family_id, user_id, type, payload) values (new.family_id, (select auth.uid()), 'plan.saved', jsonb_build_object('week_start', new.week_start));
    for d in select * from jsonb_array_elements(new.plan) loop
      insert into public.events (family_id, user_id, type, payload)
      select new.family_id, (select auth.uid()), 'dish.planned', jsonb_build_object('dish', x, 'week_start', new.week_start)
      from unnest(array[d->>'bf', d->>'snack', d->'lunch'->>'main', d->'lunch'->>'side']) x where x is not null;
    end loop;
  end if; return new; end $$;
create trigger week_saved after insert or update on public.weeks for each row execute function public.log_week_saved();

-- ---------- RPCs ----------
create or replace function public.create_family(p_name text, p_timezone text default 'Asia/Kolkata', p_locale text default 'en', p_referral text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare fid uuid; uid uuid := (select auth.uid()); ref uuid; begin
  if uid is null then raise exception 'not signed in'; end if;
  if (select count(*) from public.families where primary_admin_id = uid) >= 5 then raise exception 'family limit reached'; end if;
  if p_referral is not null then select id into ref from public.families where referral_code = p_referral; end if;
  insert into public.families (name, timezone, locale, primary_admin_id, referred_by_family_id, display_alias)
    values (trim(p_name), p_timezone, p_locale, uid, ref, trim(p_name)) returning id into fid;
  insert into public.memberships (user_id, family_id, role) values (uid, fid, 'admin');
  insert into public.family_settings (family_id) values (fid);
  insert into public.diners (family_id, label, age, is_adult, portion_weight, sort) values
    (fid, 'Man, 44', 44, true, 1.0, 0), (fid, 'Woman, 41', 41, true, 0.85, 1), (fid, 'Girl, 17', 17, false, 0.85, 2), (fid, 'Boy, 7', 7, false, 0.6, 3);
  insert into public.fruits (family_id, starter_id, name, protein, carbs, fibre, quantity, unit, sort)
    select fid, id, name, protein, carbs, fibre, quantity, unit, sort from public.starter_fruits;
  insert into public.drinks (family_id, starter_id, name, protein, carbs, fibre, kid_ok, gap, ingredients, sort)
    select fid, id, name, protein, carbs, fibre, kid_ok, gap, ingredients, sort from public.starter_drinks;
  if ref is not null then insert into public.events (family_id, user_id, type, payload) values (ref, null, 'community.referral', jsonb_build_object('at', now())); end if;
  return fid;
end $$;

create or replace function public.create_invite(p_family uuid, p_email text, p_role text)
returns table (invite_id uuid, token text) language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(24), 'hex'); iid uuid; begin
  if not public.is_admin(p_family) then raise exception 'only admins can invite'; end if;
  if p_role not in ('admin','user') then raise exception 'bad role'; end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad email'; end if;
  if (select count(*) from public.invitations where family_id = p_family and created_at > now() - interval '1 hour') >= 20 then raise exception 'too many invites, try again later'; end if;
  update public.invitations set status = 'revoked' where family_id = p_family and lower(email) = lower(p_email) and status = 'pending';
  insert into public.invitations (family_id, email, role, token_hash, invited_by)
    values (p_family, lower(trim(p_email)), p_role, encode(extensions.digest(t, 'sha256'), 'hex'), (select auth.uid())) returning id into iid;
  return query select iid, t;
end $$;

create or replace function public.revoke_invite(p_invite uuid) returns void language plpgsql security definer set search_path = '' as $$
declare fid uuid; begin
  select family_id into fid from public.invitations where id = p_invite;
  if fid is null or not public.is_admin(fid) then raise exception 'not allowed'; end if;
  update public.invitations set status = 'revoked' where id = p_invite and status = 'pending';
end $$;

create or replace function public.accept_invite(p_token text) returns uuid language plpgsql security definer set search_path = '' as $$
declare inv public.invitations; uemail text; uid uuid := (select auth.uid()); begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into inv from public.invitations where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') for update;
  if inv.id is null or inv.status <> 'pending' then raise exception 'invite is not valid'; end if;
  if inv.expires_at < now() then update public.invitations set status = 'expired' where id = inv.id; raise exception 'invite has expired'; end if;
  select email into uemail from auth.users where id = uid;
  if lower(uemail) <> lower(inv.email) then raise exception 'this invite was sent to a different email address'; end if;
  insert into public.memberships (user_id, family_id, role) values (uid, inv.family_id, inv.role)
    on conflict (user_id, family_id) do update set role = excluded.role, status = 'active';
  update public.invitations set status = 'accepted' where id = inv.id;
  return inv.family_id;
end $$;

create or replace function public.set_member_role(p_family uuid, p_user uuid, p_role text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin(p_family) then raise exception 'only admins can change roles'; end if;
  if p_role not in ('admin','user') then raise exception 'bad role'; end if;
  if p_user = (select primary_admin_id from public.families where id = p_family) and p_role <> 'admin' then raise exception 'the primary admin cannot be demoted'; end if;
  update public.memberships set role = p_role where family_id = p_family and user_id = p_user and status = 'active';
  if (select count(*) from public.memberships where family_id = p_family and role = 'admin' and status = 'active') < 1 then raise exception 'a family needs at least one admin'; end if;
end $$;

create or replace function public.remove_member(p_family uuid, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_admin(p_family) or p_user = (select auth.uid())) then raise exception 'only admins can remove members'; end if;
  if p_user = (select primary_admin_id from public.families where id = p_family) then raise exception 'the primary admin cannot be removed; transfer the role first'; end if;
  delete from public.memberships where family_id = p_family and user_id = p_user;
  delete from public.push_subscriptions where family_id = p_family and user_id = p_user;
  if (select count(*) from public.memberships where family_id = p_family and role = 'admin' and status = 'active') < 1 then raise exception 'a family needs at least one admin'; end if;
end $$;

create or replace function public.transfer_primary(p_family uuid, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select primary_admin_id from public.families where id = p_family) <> (select auth.uid()) then raise exception 'only the primary admin can transfer the role'; end if;
  if not exists (select 1 from public.memberships where family_id = p_family and user_id = p_user and role = 'admin' and status = 'active') then raise exception 'the new primary admin must already be an admin'; end if;
  update public.families set primary_admin_id = p_user where id = p_family;
  insert into public.events (family_id, user_id, type, payload) values (p_family, (select auth.uid()), 'audit.primary.transfer', jsonb_build_object('to', p_user));
end $$;

create or replace function public.delete_family(p_family uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin(p_family) then raise exception 'only admins can delete the family'; end if;
  delete from public.families where id = p_family;
end $$;

create or replace function public.export_family(p_family uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin(p_family) then raise exception 'only admins can export'; end if;
  return jsonb_build_object(
    'family', (select to_jsonb(f) - 'referral_code' from public.families f where id = p_family),
    'settings', (select to_jsonb(s) from public.family_settings s where family_id = p_family),
    'diners', (select coalesce(jsonb_agg(d), '[]') from public.diners d where family_id = p_family),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('email', p.email, 'role', m.role)), '[]') from public.memberships m join public.profiles p on p.id = m.user_id where m.family_id = p_family),
    'dishes', (select coalesce(jsonb_agg(x), '[]') from public.dishes x where family_id = p_family),
    'dish_state', (select coalesce(jsonb_agg(x), '[]') from public.dish_state x where family_id = p_family),
    'fruits', (select coalesce(jsonb_agg(x), '[]') from public.fruits x where family_id = p_family),
    'drinks', (select coalesce(jsonb_agg(x), '[]') from public.drinks x where family_id = p_family),
    'weeks', (select coalesce(jsonb_agg(x), '[]') from public.weeks x where family_id = p_family),
    'ticks', (select coalesce(jsonb_agg(x), '[]') from public.week_ticks x where family_id = p_family),
    'exported_at', now());
end $$;

create or replace function public.export_me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('profile', (select to_jsonb(p) from public.profiles p where id = (select auth.uid())),
    'memberships', (select coalesce(jsonb_agg(jsonb_build_object('family', f.name, 'role', m.role)), '[]') from public.memberships m join public.families f on f.id = m.family_id where m.user_id = (select auth.uid())),
    'recipes_created', (select coalesce(jsonb_agg(d), '[]') from public.dishes d where owner_user_id = (select auth.uid())),
    'exported_at', now()) $$;

-- Before deleting an account the user must not be the primary admin or last admin of any family.
create or replace function public.account_delete_blockers() returns setof text language sql stable security definer set search_path = '' as $$
  select f.name from public.families f where f.primary_admin_id = (select auth.uid())
  union
  select f.name from public.memberships m join public.families f on f.id = m.family_id
   where m.user_id = (select auth.uid()) and m.role = 'admin'
     and (select count(*) from public.memberships x where x.family_id = m.family_id and x.role = 'admin' and x.status = 'active') = 1 $$;

-- Saving a week with a version guard: two people regenerating at once -> one wins, the other gets a conflict and reloads.
create or replace function public.upsert_week(p_family uuid, p_week date, p_status text, p_plan jsonb, p_locks jsonb, p_regen int, p_swaps int, p_expected int)
returns public.weeks language plpgsql security invoker set search_path = '' as $$
declare r public.weeks; begin
  if p_expected = 0 then
    insert into public.weeks (family_id, week_start, status, seed, regen_count, swap_count, plan, locks, version, updated_by)
    values (p_family, p_week, p_status, p_week::text, p_regen, p_swaps, p_plan, p_locks, 1, (select auth.uid()))
    on conflict (family_id, week_start) do nothing returning * into r;
  else
    update public.weeks set status = p_status, regen_count = p_regen, swap_count = p_swaps, plan = p_plan, locks = p_locks, version = version + 1, updated_by = (select auth.uid())
    where family_id = p_family and week_start = p_week and version = p_expected returning * into r;
  end if;
  if r.id is null then raise exception 'version_conflict' using errcode = 'P0409'; end if;
  return r;
end $$;

-- Discard draft weeks after rules change (saved weeks are never touched).
create or replace function public.discard_drafts(p_family uuid) returns int language plpgsql security invoker set search_path = '' as $$
declare n int; begin delete from public.weeks where family_id = p_family and status = 'draft'; get diagnostics n = row_count; return n; end $$;

-- v2: popular dishes across families, only with at least 5 contributing families, no family identity.
create or replace function public.popular_dishes(p_days int default 28) returns table (dish_id text, name text, families bigint) language sql stable security definer set search_path = '' as $$
  select e.payload->>'dish', d.name, count(distinct e.family_id) from public.events e join public.dishes d on d.id = e.payload->>'dish' and d.scope in ('global','community')
  where e.type = 'dish.planned' and e.at > now() - make_interval(days => p_days)
  group by 1, 2 having count(distinct e.family_id) >= 5 order by 3 desc limit 30 $$;

revoke execute on all functions in schema public from anon, public;
grant execute on function public.create_family(text,text,text,text), public.create_invite(uuid,text,text), public.revoke_invite(uuid), public.accept_invite(text),
  public.set_member_role(uuid,uuid,text), public.remove_member(uuid,uuid), public.transfer_primary(uuid,uuid), public.delete_family(uuid),
  public.export_family(uuid), public.export_me(), public.account_delete_blockers(), public.upsert_week(uuid,date,text,jsonb,jsonb,int,int,int),
  public.discard_drafts(uuid), public.popular_dishes(int), public.is_member(uuid), public.is_admin(uuid) to authenticated;

-- ---------- realtime ----------
alter publication supabase_realtime add table public.weeks, public.week_ticks, public.dishes, public.dish_state, public.family_settings,
  public.fruits, public.drinks, public.diners, public.memberships, public.families;
