-- v3: bigger library (soups, desserts, sauces; region; detail), onboarding taste profile, recipe generation queue.
alter table public.dishes drop constraint if exists dishes_type_check;
alter table public.dishes add constraint dishes_type_check check (type = any (array['b','l','w','s','sd','r','br','c','so','ds','sa']));
alter table public.dishes
  add column if not exists region text not null default '',
  add column if not exists time_min int,
  add column if not exists serves_note text,
  add column if not exists detail_status text not null default 'none' check (detail_status in ('none','queued','working','ready','failed'));

-- what the family told us during setup, and what the taste model made of it
alter table public.family_settings
  add column if not exists profile jsonb not null default '{}',
  add column if not exists taste jsonb not null default '{}',
  add column if not exists onboarded boolean not null default false;

create table if not exists public.recipe_jobs (
  id bigserial primary key,
  dish_id text not null references public.dishes(id) on delete cascade,
  mode text not null check (mode in ('new','expand')),
  status text not null default 'queued' check (status in ('queued','working','ready','failed')),
  error text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.recipe_jobs enable row level security;
create or replace function public.claim_recipe_job() returns bigint language sql security definer set search_path = '' as $$
  update public.recipe_jobs set status = 'working', updated_at = now()
  where id = (select id from public.recipe_jobs where status = 'queued' order by id limit 1 for update skip locked)
  returning id $$;
revoke execute on function public.claim_recipe_job() from anon, authenticated, public;
