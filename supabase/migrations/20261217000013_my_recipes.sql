-- My recipes: once curated, a family's planner and swaps only use dishes it has added (dish_state.enabled = true).
alter table public.family_settings add column if not exists curated boolean not null default false;
-- the original 122 starter dishes, used to fill a balanced starting list
alter table public.dishes add column if not exists core boolean not null default false;
update public.dishes set core = true where scope = 'global' and created_at < '2026-12-17';
