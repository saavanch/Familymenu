-- Run once after setting the function secrets (CRON_SECRET, VAPID_*). Calls the reminder function every hour.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('family-menu-saturday-reminder', '0 * * * *', $$
  select net.http_post(
    url := 'https://nlyjqpiqghfnivvkgaur.supabase.co/functions/v1/saturday-reminder',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret', '<same value as CRON_SECRET>'),
    body := '{}'::jsonb)
$$);
