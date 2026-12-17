-- Each person's own food rule; the planner adds a second dish for anyone a meal does not suit.
alter table public.diners add column if not exists diet text check (diet in ('vegan','veg','egg','nonveg'));
