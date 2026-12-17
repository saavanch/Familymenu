-- Things a family adds by hand to a week's shopping list.
create table if not exists public.shop_extra (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  week_start date not null,
  name text not null check (length(name) between 1 and 60),
  qty numeric not null check (qty >= 0 and qty < 1000000),
  unit text not null check (unit in ('g','ml','pc','tsp')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now());
create index if not exists shop_extra_fw on public.shop_extra (family_id, week_start);
alter table public.shop_extra enable row level security;
create policy "members manage extra items" on public.shop_extra for all using (public.is_member(family_id)) with check (public.is_member(family_id));
grant select, insert, update, delete on public.shop_extra to authenticated;
alter publication supabase_realtime add table public.shop_extra;
