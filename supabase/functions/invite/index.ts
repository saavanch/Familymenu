// Creates a family invite (admins only, enforced by the database) and emails the link if Resend is configured.
import { createClient } from 'npm:@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { family_id, email, role } = await req.json();
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization')! } } });
    const { data, error } = await sb.rpc('create_invite', { p_family: family_id, p_email: email, p_role: role });
    if (error) return json({ error: error.message }, 400);
    const token = (data as any[])[0].token;
    const app = Deno.env.get('APP_URL') || req.headers.get('origin') || '';
    const link = `${app}/invite?token=${token}`;
    const { data: fam } = await sb.from('families').select('name').eq('id', family_id).single();
    const key = Deno.env.get('RESEND_API_KEY'); let emailed = false;
    if (key) {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({
        from: Deno.env.get('INVITE_FROM') || 'Family Menu <onboarding@resend.dev>', to: [email], subject: `You're invited to ${fam?.name || 'a family'} on Family Menu`,
        html: `<p>You have been invited to join <b>${escape(fam?.name || 'a family')}</b> on Family Menu as ${role === 'admin' ? 'an Admin' : 'a User'}.</p><p><a href="${link}">Join the family</a></p><p>This link works for 7 days and only for ${escape(email)}.</p>` }) });
      emailed = r.ok;
    }
    return json({ link, emailed });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500) }
});
