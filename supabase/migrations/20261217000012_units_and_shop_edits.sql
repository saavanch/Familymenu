-- Family's preferred unit (g or pcs) per countable item, and per-week amount changes on the shopping list.
alter table public.family_settings add column if not exists unit_prefs jsonb not null default '{}'::jsonb;
create table if not exists public.shop_edits (
  family_id uuid not null references public.families(id) on delete cascade,
  week_start date not null,
  item_key text not null check (length(item_key) <= 120),
  qty numeric not null check (qty >= 0 and qty < 1000000),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (family_id, week_start, item_key));
alter table public.shop_edits enable row level security;
create policy "members manage shop edits" on public.shop_edits for all using (public.is_member(family_id)) with check (public.is_member(family_id));
grant select, insert, update, delete on public.shop_edits to authenticated;
alter publication supabase_realtime add table public.shop_edits;
-- any member may choose the unit; settings otherwise stay admin-only
create or replace function public.set_unit_pref(p_family uuid, p_name text, p_unit text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_family) then raise exception 'not a member'; end if;
  if p_unit not in ('g', 'pc') or length(p_name) > 60 then raise exception 'bad unit'; end if;
  update public.family_settings set unit_prefs = unit_prefs || jsonb_build_object(lower(trim(p_name)), p_unit) where family_id = p_family;
end $$;
revoke execute on function public.set_unit_pref(uuid, text, text) from anon, public;
grant execute on function public.set_unit_pref(uuid, text, text) to authenticated;
