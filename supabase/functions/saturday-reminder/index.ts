// Runs hourly from pg_cron. Sends "Next week's menu is ready" when it is the family's reminder hour on their reminder day.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

Deno.serve(async req => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('forbidden', { status: 403 });
  const pub = Deno.env.get('VAPID_PUBLIC_KEY'), priv = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!pub || !priv) return new Response('VAPID keys not set', { status: 500 });
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@example.com', pub, priv);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: fams } = await sb.from('families').select('id,timezone,family_settings(reminder)');
  let sent = 0;
  for (const f of fams || []) {
    const rem = (f as any).family_settings?.reminder || { day: 'Saturday', time: '09:00' };
    const now = new Intl.DateTimeFormat('en-GB', { timeZone: f.timezone, weekday: 'long', hour: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const get = (t: string) => now.find(p => p.type === t)?.value || '';
    if (get('weekday') !== rem.day || get('hour') !== String(rem.time).slice(0, 2)) continue;
    const local = new Date(`${get('year')}-${get('month')}-${get('day')}T12:00:00Z`); const dow = local.getUTCDay(); local.setUTCDate(local.getUTCDate() + (dow === 6 ? 2 : dow === 0 ? 1 : 8 - dow));
    const week = local.toISOString().slice(0, 10);
    const { error: dup } = await sb.from('reminder_log').insert({ family_id: f.id, week_start: week }); if (dup) continue;
    const { data: subs } = await sb.from('push_subscriptions').select('id,endpoint,keys').eq('family_id', f.id);
    for (const s of subs || []) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys as any }, JSON.stringify({ title: 'Family Menu', body: "Next week's menu is ready", url: '/' })); sent++ }
      catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from('push_subscriptions').delete().eq('id', s.id) }
    }
  }
  return new Response(JSON.stringify({ sent }), { headers: { 'Content-Type': 'application/json' } });
});
