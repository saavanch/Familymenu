-- server-side queue for starter photos; only the service role can claim jobs
create or replace function public.claim_photo_job() returns uuid language sql security definer set search_path = '' as $$
  update public.photo_jobs set status = 'working'
  where id = (select id from public.photo_jobs where status = 'queued' order by created_at limit 1 for update skip locked)
  returning id $$;
revoke execute on function public.claim_photo_job() from anon, authenticated, public;

-- queue every starter dish, fruit and drink that has no photo yet
insert into public.photo_jobs (kind, ref_id, name)
  select 'dish', id, name from public.dishes where scope = 'global' and photo_url is null
  union all select 'fruit', id, name from public.starter_fruits where photo_url is null
  union all select 'drink', id, name from public.starter_drinks where photo_url is null;
update public.dishes set photo_status = 'queued' where scope = 'global' and photo_url is null;

-- batch key read only by the generator (service role); no client access
create table if not exists public.app_secrets (key text primary key, value text not null);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets values ('photo_batch', encode(gen_random_bytes(24), 'hex')) on conflict (key) do nothing;
-- run the queue: six photos a minute until it is empty (see README to remove)
-- select cron.schedule('photo-batch', '* * * * *', $job$ ... $job$);
