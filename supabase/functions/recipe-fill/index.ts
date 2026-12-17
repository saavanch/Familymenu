// "Paste a recipe and fill the form": behind the recipe_llm_fill feature flag. Needs ANTHROPIC_API_KEY (from the Claude Console).
import { createClient } from 'npm:@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const PROMPT = `Turn the recipe below into JSON for a family meal planner. Reply with JSON only, no prose. Shape:
{"name":string,"type":"b"|"l"|"w"|"s"|"sd"|"r"|"br"|"c","goes":""|"R"|"T"|"E"|"S"|"solo","protein":number,"carbs":number,"fibre":number,
"tags":string[],"ingredients":[{"n":string,"q":number,"u":"g"|"ml"|"pc"|"tsp"|"tbsp"}],"steps":string[],"prep":[{"k":"S"|"N","t":string}]}
type: b breakfast, l lunch main, w weekend lunch, s snack, sd side, r rice, br bread, c chutney. goes (mains only): R rice days, T roti days, E either, S complete meal.
Quantities are for ONE adult portion, metric. Nutrition is a rough estimate in grams per adult portion.
tags may include: ck pn eg fi sp tr rh sd nd kid lt dn ir ca bt ap po. Leave out salt, cooking oil, turmeric and chilli powder.
prep: S for a Sunday job (soak, grind, marinate ahead), N for the evening before. Steps short, one action each.`;
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const { text, family_id } = await req.json();
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization')! } } });
  const { data: member } = await sb.rpc('is_member', { fid: family_id }); if (!member) return json({ error: 'not a member of this family' }, 403);
  const { data: flags } = await sb.from('feature_flags').select('scope,family_id,value').eq('key', 'recipe_llm_fill');
  const fam = flags?.find(f => f.scope === 'family' && f.family_id === family_id); const plat = flags?.find(f => f.scope === 'platform');
  if ((fam ?? plat)?.value !== true) return json({ error: 'Recipe fill is not switched on' }, 403);
  if (!text || String(text).length > 12000) return json({ error: 'Paste between 1 and 12,000 characters' }, 400);
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: Deno.env.get('ANTHROPIC_MODEL') || 'claude-haiku-5-5', max_tokens: 1500, messages: [{ role: 'user', content: PROMPT + '\n\nRecipe:\n' + text }] }) });
  if (!r.ok) return json({ error: 'The recipe reader is unavailable right now' }, 502);
  const out = await r.json(); const raw = out.content?.[0]?.text || ''; const m = raw.match(/\{[\s\S]*\}/);
  try { return json(JSON.parse(m ? m[0] : raw)) } catch { return json({ error: 'Could not read that recipe' }, 422) }
});
