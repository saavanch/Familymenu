-- Items a family swiped off this week's shopping list (not needed). Shared by all members.
create table if not exists public.shop_removed (
  family_id uuid not null references public.families(id) on delete cascade,
  week_start date not null,
  item_key text not null check (length(item_key) <= 120),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (family_id, week_start, item_key));
alter table public.shop_removed enable row level security;
create policy "members manage removed items" on public.shop_removed for all using (public.is_member(family_id)) with check (public.is_member(family_id));
grant select, insert, delete on public.shop_removed to authenticated;
alter publication supabase_realtime add table public.shop_removed;
