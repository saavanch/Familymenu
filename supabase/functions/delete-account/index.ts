// Deletes the signed-in user's account, unless they are the primary or last admin of a family.
import { createClient } from 'npm:@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const user = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization')! } } });
  const { data: u } = await user.auth.getUser(); if (!u.user) return json({ error: 'not signed in' }, 401);
  const { data: blockers } = await user.rpc('account_delete_blockers');
  if ((blockers as string[])?.length) return json({ error: 'Transfer or delete these families first: ' + (blockers as string[]).join(', ') }, 400);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await admin.auth.admin.deleteUser(u.user.id);
  return error ? json({ error: error.message }, 500) : json({ ok: true });
});
