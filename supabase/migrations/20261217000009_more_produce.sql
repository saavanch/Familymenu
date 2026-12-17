-- 32 more fruits and 35 more drinks (see the SQL run on 17 Dec); regions mark local produce.
-- Routine and treat drinks (tea, coffee, shakes) start out of the daily rotation (in_rotation = false).
alter table public.starter_fruits add column if not exists regions text[] not null default '{}';
alter table public.starter_drinks add column if not exists regions text[] not null default '{}', add column if not exists in_rotation boolean not null default true;
alter table public.fruits add column if not exists regions text[] not null default '{}';
alter table public.drinks add column if not exists regions text[] not null default '{}';
create or replace function public.produce_from_starter() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.starter_id is not null then
    if tg_table_name = 'drinks' then select s.regions, s.in_rotation into new.regions, new.enabled from public.starter_drinks s where s.id = new.starter_id;
    else select s.regions into new.regions from public.starter_fruits s where s.id = new.starter_id; end if;
    new.regions := coalesce(new.regions, '{}'); new.enabled := coalesce(new.enabled, true);
  end if; return new;
end $$;
create trigger from_starter before insert on public.drinks for each row execute function public.produce_from_starter();
create trigger from_starter before insert on public.fruits for each row execute function public.produce_from_starter();
