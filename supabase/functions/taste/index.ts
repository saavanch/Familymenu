// Learns a family's taste from their setup answers and ranks the library for them.
// Input { family_id }. Reads family_settings.profile, writes family_settings.taste:
// { boost: {dishId: 1..3}, avoid: [dishId], summary, cuisines } — used by the planner, swaps and the default library view.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENAI = Deno.env.get('OPENAI_API_KEY');
const MODEL = Deno.env.get('TASTE_MODEL') ?? 'gpt-5.6-luna';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const schema = { type: 'object', additionalProperties: false, required: ['summary', 'boost', 'avoid'], properties: {
  summary: { type: 'string', description: 'two friendly sentences describing this family\'s taste, addressed to them' },
  boost: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'w'], properties: { id: { type: 'string' }, w: { type: 'integer', enum: [1, 2, 3] } } },
    description: 'dishes this family will most likely enjoy AND the cook is happy to make; 3 = strong fit' },
  avoid: { type: 'array', items: { type: 'string' }, description: 'dish ids that clash with their food rules, the cook\'s dislikes, or are far from their taste' },
} };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const { data: u } = await db.auth.getUser(req.headers.get('Authorization')?.replace('Bearer ', '') ?? '');
  if (!u?.user) return json({ error: 'sign in first' }, 401);
  const { family_id } = await req.json().catch(() => ({}));
  const { data: mem } = await db.from('memberships').select('role').eq('family_id', family_id).eq('user_id', u.user.id).eq('status', 'active').maybeSingle();
  if (mem?.role !== 'admin') return json({ error: 'only an admin can set up the family taste' }, 403);
  const { data: st } = await db.from('family_settings').select('profile').eq('family_id', family_id).single();
  const p = st?.profile || {};
  const { data: ppl } = await db.from('diners').select('label,age,diet').eq('family_id', family_id).order('sort');
  const members = (ppl || []).map((x: any) => `${x.label} (${x.age}, ${x.diet || p.diet || 'nonveg'})`).join(', ');
  const { data: dishes } = await db.from('dishes').select('id,name,type,cuisine,region,tags').or(`scope.eq.global,family_id.eq.${family_id}`);
  const byId = Object.fromEntries((dishes || []).map((d: any) => [d.id, d]));
  const names = (ids: string[] = []) => ids.map(i => byId[i]?.name).filter(Boolean).join(', ') || 'none';
  const lib = (dishes || []).map((d: any) => `${d.id}|${d.name}|${d.type}|${d.cuisine}|${d.region}|${(d.tags || []).join(',')}`).join('\n');
  if (!OPENAI) return json({ error: 'taste model not set up' }, 500);
  const prompt = `A family set up a weekly Indian home meal planner. Rank the library for them.
Family: from ${p.place || '-'}, ${(p.states?.length ? p.states : [p.state]).filter(Boolean).join(' + ') || '-'}. Food rules: ${p.diet || 'nonveg'}${p.meats?.length ? ' (eats: ' + p.meats.join(', ') + ')' : ''}${p.noOnionGarlic ? ', no onion or garlic' : ''}.
People: ${members || '-'}. Food rules can differ per person; the planner adds a second dish for anyone a meal does not suit, so boost plenty of dishes that suit the strictest members too.
Cuisines they want: ${(p.cuisines || []).join(', ') || 'any'}.
Family favourites: ${names(p.familyFavs)}.
The cook usually makes: ${names(p.cookUsual)}. The cook enjoys making: ${names(p.cookLikes)}. The cook would rather not make: ${names(p.cookAvoid)}.
The cook's comfort matters most: favour dishes the cook usually makes or enjoys and that the family likes; similar dishes from the same region count too. If the family comes from more than one state, balance dishes from all of them.
Avoid anything breaking their food rules, anything the cook would rather not make, and dishes clearly outside their cuisines (but keep everyday basics like rice, roti, chutneys, fruit-friendly breakfasts).
Library (id|name|type|cuisine|region|tags; types b breakfast, l lunch, w weekend, s snack, sd side, r rice, br bread, c chutney, so soup, sa sauce, ds dessert):
${lib}
Return 60-120 boosts across all types (especially b, l, w, s, sd) and every dish to avoid.`;
  const res = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${OPENAI}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, input: prompt, reasoning: { effort: 'low' }, text: { format: { type: 'json_schema', name: 'taste', strict: true, schema } } }) });
  const body = await res.json(); if (!res.ok) return json({ error: body?.error?.message ?? 'taste model failed' }, 502);
  const text = body.output_text ?? body.output?.flatMap((o: any) => o.content ?? []).find((c: any) => c.type === 'output_text')?.text;
  const r = JSON.parse(text);
  const boost: Record<string, number> = {}; for (const b of r.boost || []) if (byId[b.id]) boost[b.id] = b.w;
  for (const id of p.familyFavs || []) if (byId[id]) boost[id] = 3; for (const id of p.cookLikes || []) if (byId[id]) boost[id] = Math.max(boost[id] || 0, 3); for (const id of p.cookUsual || []) if (byId[id]) boost[id] = Math.max(boost[id] || 0, 2);
  const avoid = [...new Set([...(r.avoid || []).filter((i: string) => byId[i] && !boost[i]), ...(p.cookAvoid || [])])];
  const taste = { boost, avoid, summary: r.summary, cuisines: p.cuisines || [], at: new Date().toISOString() };
  await db.from('family_settings').update({ taste }).eq('family_id', family_id);
  return json(taste);
});
