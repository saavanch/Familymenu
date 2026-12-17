// Reads a photo of a recipe (a cookbook page, a handwritten card) and returns it in the app's recipe format.
// The family uploads the photo to uploads/<family_id>/..., then calls this with { family_id, path }.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENAI = Deno.env.get('OPENAI_API_KEY');
const MODEL = Deno.env.get('SCAN_MODEL') ?? 'gpt-5.6-luna';
const DAILY = 20;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const TAGS = ['ck', 'pn', 'eg', 'fi', 'sp', 'tr', 'rh', 'sd', 'nd', 'kid', 'lt', 'dn', 'ir', 'ca', 'bt', 'ap', 'po'];
const schema = {
  type: 'object', additionalProperties: false,
  required: ['readable', 'name', 'type', 'goes', 'cuisine', 'protein', 'carbs', 'fibre', 'servings', 'ingredients', 'steps', 'prep', 'tags'],
  properties: {
    readable: { type: 'boolean', description: 'false if the photo is not a recipe or cannot be read' },
    name: { type: 'string' },
    type: { type: 'string', enum: ['b', 'l', 'w', 's', 'sd', 'r', 'br', 'c'], description: 'b breakfast, l lunch main curry/dal/sabzi, w weekend special lunch, s snack, sd side dish, r rice dish, br bread, c chutney' },
    goes: { type: 'string', enum: ['', 'R', 'T', 'E', 'S', 'solo'], description: 'for lunch mains: R with rice, T with roti, E either, S complete meal, solo rice dish served as the main; empty otherwise' },
    cuisine: { type: 'string', description: 'e.g. North Indian, South Indian, Kerala, Mangalorean, Indo-Chinese, Continental, Street food' },
    protein: { type: 'number', description: 'grams per adult portion, estimate' }, carbs: { type: 'number' }, fibre: { type: 'number' },
    servings: { type: 'number', description: 'servings the original recipe makes' },
    ingredients: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'q', 'u'], properties: {
      n: { type: 'string', description: 'plain lowercase ingredient name, e.g. onion, toor dal, cumin seeds' }, q: { type: 'number', description: 'quantity for ONE adult portion' }, u: { type: 'string', enum: ['g', 'ml', 'pc', 'tsp', 'tbsp'] } } } },
    steps: { type: 'array', items: { type: 'string' } },
    prep: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['k', 't'], properties: { k: { type: 'string', enum: ['S', 'N'] }, t: { type: 'string' } } } },
    tags: { type: 'array', items: { type: 'string', enum: TAGS } },
  },
};
const PROMPT = `You read a photo of a recipe for an Indian family meal-planning app.
Copy the recipe faithfully; do not invent dishes. Convert every quantity to ONE adult portion (divide by the servings) in g, ml, pc, tsp or tbsp
(cups → ml or g, "1 onion" → pc). Leave out salt, water and cooking oil. Steps: short, one action each, in order.
prep: jobs to do ahead — S for the Sunday before (soak, grind, make masala) or N for the evening before (soak overnight, thaw, marinate).
tags: ck chicken, pn paneer, eg egg, fi fish, sp sprouts, tr treat/fried, rh reheats well, sd south indian, nd north indian, kid kid-friendly, lt light, dn can be dinner, ir iron-rich, ca calcium-rich, bt batter-based, ap eaten with aapam, po potato.
Estimate protein, carbs and fibre per adult portion. If the photo is not a readable recipe, set readable false and leave other fields empty.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!OPENAI) return json({ error: 'Recipe scanning is not set up yet' }, 500);
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const { data: u } = await db.auth.getUser(req.headers.get('Authorization')?.replace('Bearer ', '') ?? '');
  if (!u?.user) return json({ error: 'sign in first' }, 401);
  const { family_id, path } = await req.json().catch(() => ({}));
  if (!family_id || !path || !String(path).startsWith(`${family_id}/`)) return json({ error: 'bad request' }, 400);
  const { data: mem } = await db.from('memberships').select('role').eq('family_id', family_id).eq('user_id', u.user.id).eq('status', 'active').maybeSingle();
  if (!mem) return json({ error: 'not allowed' }, 403);
  const since = new Date(Date.now() - 86400000).toISOString();
  const { count } = await db.from('events').select('id', { count: 'exact', head: true }).eq('family_id', family_id).eq('type', 'recipe.scanned').gte('at', since);
  if ((count ?? 0) >= DAILY) return json({ error: `You can scan ${DAILY} recipes a day. Try again tomorrow.` }, 429);

  const { data: blob, error: dlErr } = await db.storage.from('uploads').download(path);
  if (dlErr || !blob) return json({ error: 'could not read the photo' }, 400);
  const bytes = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const dataUrl = `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`;

  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST', headers: { Authorization: `Bearer ${OPENAI}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, input: [{ role: 'user', content: [{ type: 'input_text', text: PROMPT }, { type: 'input_image', image_url: dataUrl, detail: 'high' }] }],
      text: { format: { type: 'json_schema', name: 'recipe', strict: true, schema } } }),
  });
  const body = await res.json();
  await db.storage.from('uploads').remove([path]); // the photo is only needed for this read
  if (!res.ok) return json({ error: body?.error?.message ?? 'could not read the recipe' }, 502);
  const text = body.output_text ?? body.output?.flatMap((o: any) => o.content ?? []).find((c: any) => c.type === 'output_text')?.text;
  let r: any; try { r = JSON.parse(text) } catch { return json({ error: 'could not read the recipe' }, 502) }
  await db.from('events').insert({ family_id, user_id: u.user.id, type: 'recipe.scanned', payload: { name: r.name, readable: r.readable } });
  if (!r.readable) return json({ error: 'That photo does not look like a readable recipe. Try a sharper, straight-on photo.' }, 422);
  return json(r);
});
