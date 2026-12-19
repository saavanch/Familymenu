-- Shared product library (brands, packs, photos, health), family prices from bills, typical prices per ingredient,
-- in-app notifications, and a weekly budget.

-- products: one row per branded or loose product, shared by every family. Anyone signed in can read and add;
-- details are filled in by the enrich-product function (Open Food Facts first, then AI estimates).
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  brand text check (length(brand) <= 80),
  ingredient text check (length(ingredient) <= 60),          -- the generic ingredient it stands for ("toor dal")
  pack_qty numeric check (pack_qty is null or (pack_qty > 0 and pack_qty < 1000000)),
  pack_unit text check (pack_unit in ('g','ml','pc')),
  category text,
  barcode text,
  image_url text,
  image_credit text,
  nutriscore text check (nutriscore in ('a','b','c','d','e')),
  nova int check (nova between 1 and 4),
  health int check (health between 0 and 100),
  health_notes text[] not null default '{}',
  ingredients_text text,
  status text not null default 'enriching' check (status in ('enriching','ready','failed')),
  source text not null default 'user' check (source in ('user','bill','off','seed')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create unique index if not exists products_name_brand on public.products (lower(name), lower(coalesce(brand, '')));
create index if not exists products_search on public.products using gin (to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || coalesce(ingredient, '')));
create index if not exists products_ingredient on public.products (lower(ingredient));
alter table public.products enable row level security;
create policy "signed in read products" on public.products for select to authenticated using (true);
create policy "signed in add products" on public.products for insert to authenticated with check (status = 'enriching' and created_by = auth.uid());
grant select, insert on public.products to authenticated;

-- what a family paid (from bills or typed in); private to the family
create table if not exists public.family_prices (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  ingredient text not null check (length(ingredient) <= 60),
  qty numeric not null check (qty > 0),
  unit text not null check (unit in ('g','ml','pc')),
  price numeric not null check (price >= 0 and price < 1000000),   -- rupees for that qty
  store text check (length(store) <= 60),
  bought_on date not null default current_date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now());
create index if not exists family_prices_fi on public.family_prices (family_id, lower(ingredient), bought_on desc);
alter table public.family_prices enable row level security;
create policy "members manage prices" on public.family_prices for all using (public.is_member(family_id)) with check (public.is_member(family_id));
grant select, insert, update, delete on public.family_prices to authenticated;

-- typical price per ingredient (rupees per kg, litre or piece), estimated once; families' own prices win
create table if not exists public.ingredient_prices (
  ingredient text primary key,
  unit text not null check (unit in ('g','ml','pc')),
  per_unit numeric not null check (per_unit >= 0),        -- rupees per 1 g, 1 ml or 1 piece
  health int check (health between 0 and 100),
  health_notes text[] not null default '{}',
  updated_at timestamptz not null default now());
alter table public.ingredient_prices enable row level security;
create policy "signed in read typical prices" on public.ingredient_prices for select to authenticated using (true);
grant select on public.ingredient_prices to authenticated;

-- notifications: for one person (user_id) or the whole family (user_id null)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null check (length(kind) <= 30),
  title text not null check (length(title) <= 140),
  body text check (length(body) <= 600),
  link text check (length(link) <= 60),
  dedupe text check (length(dedupe) <= 120),
  read_by uuid[] not null default '{}',
  created_at timestamptz not null default now());
create unique index if not exists notifications_dedupe on public.notifications (family_id, dedupe) where dedupe is not null;
create index if not exists notifications_fam on public.notifications (family_id, created_at desc);
alter table public.notifications enable row level security;
create policy "members read notifications" on public.notifications for select using (public.is_member(family_id) and (user_id is null or user_id = auth.uid()));
create policy "members add notifications" on public.notifications for insert with check (public.is_member(family_id));
grant select, insert on public.notifications to authenticated;
-- mark read without being able to change anything else
create or replace function public.mark_notifications_read(p_family uuid) returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_by = array_append(read_by, auth.uid())
  where family_id = p_family and public.is_member(p_family) and not (auth.uid() = any(read_by)) and (user_id is null or user_id = auth.uid()) $$;
revoke execute on function public.mark_notifications_read(uuid) from anon, public;
grant execute on function public.mark_notifications_read(uuid) to authenticated;

alter table public.family_settings add column if not exists budget_week numeric check (budget_week is null or (budget_week >= 0 and budget_week < 10000000));

-- background work queue for product details
create table if not exists public.product_jobs (
  id bigserial primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  family_id uuid references public.families(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','working','ready','failed')),
  error text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.product_jobs enable row level security;
create or replace function public.claim_product_job() returns bigint language sql security definer set search_path = '' as $$
  update public.product_jobs set status = 'working', updated_at = now()
  where id = (select id from public.product_jobs where status = 'queued' order by id limit 1 for update skip locked) returning id $$;
revoke execute on function public.claim_product_job() from anon, authenticated, public;
-- a new product queues itself for details
create or replace function public.queue_product() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'enriching' then
    insert into public.product_jobs (product_id, family_id)
    values (new.id, (select m.family_id from public.memberships m where m.user_id = new.created_by and m.status = 'active' limit 1));
  end if; return new;
end $$;
create trigger product_queue after insert on public.products for each row execute function public.queue_product();

alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.products;
