// Writes a full recipe (complete ingredients per adult portion, detailed steps, prep-ahead, nutrition) for one library dish.
// Run by the server queue (x-batch-secret). mode 'new' fills a stub; 'expand' rewrites a starter recipe in full detail.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENAI = Deno.env.get('OPENAI_API_KEY');
const MODEL = Deno.env.get('RECIPE_MODEL') ?? 'gpt-5.6-luna';
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });

const TAGS = ['ck', 'pn', 'eg', 'fi', 'sp', 'tr', 'rh', 'sd', 'nd', 'kid', 'lt', 'dn', 'ir', 'ca', 'bt', 'ap', 'po'];
const schema = {
  type: 'object', additionalProperties: false,
  required: ['ingredients', 'steps', 'prep', 'protein', 'carbs', 'fibre', 'kcal', 'portion_g', 'time_min', 'serves_note', 'tags', 'tips'],
  properties: {
    ingredients: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'q', 'u'], properties: {
      n: { type: 'string' }, q: { type: 'number' }, u: { type: 'string', enum: ['g', 'ml', 'pc', 'tsp', 'tbsp'] } } } },
    steps: { type: 'array', items: { type: 'string' } },
    prep: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['k', 't'], properties: { k: { type: 'string', enum: ['S', 'N'] }, t: { type: 'string' } } } },
    protein: { type: 'number' }, carbs: { type: 'number' }, fibre: { type: 'number' }, kcal: { type: 'number', description: 'calories per adult portion' },
    portion_g: { type: 'integer', description: 'approximate weight in grams of ONE cooked adult portion as served (e.g. biryani ~400, dal ~200, 2 rotis ~80)' },
    time_min: { type: 'integer', description: 'active + cooking time in minutes, excluding overnight soaking' },
    serves_note: { type: 'string', description: 'one line on how it is served, e.g. "with ghee rice and raita"' },
    tags: { type: 'array', items: { type: 'string', enum: TAGS } },
    tips: { type: 'array', items: { type: 'string' }, description: '1-3 short tips that make the dish taste authentic' },
  },
};
const NAMES = 'onion, tomato, potato, ginger, garlic, green chilli, curry leaves, coriander leaves, mint leaves, lemon, coconut, grated coconut, coconut milk, curd, milk, ghee, butter, cream, paneer, eggs, chicken, mutton, fish, prawn, basmati rice, raw rice, idli rice, wheat flour, maida, rava, besan, rice flour, toor dal, moong dal, urad dal, chana dal, masoor dal, rajma, kabuli chana, tamarind, jaggery, sugar, mustard seeds, cumin seeds, fennel seeds, fenugreek seeds, cardamom, cloves, cinnamon, bay leaf, star anise, black pepper, red chilli powder, kashmiri chilli powder, coriander powder, turmeric powder, garam masala, dry red chilli, asafoetida, cashews, saffron, oil, coconut oil, salt';

function prompt(d: any, mode: string) {
  const old = mode === 'expand' && d.ingredients?.length ? `\nThe app's current short version (improve and complete it, keep the dish the same): ingredients ${JSON.stringify(d.ingredients)}; steps ${JSON.stringify(d.steps)}.` : '';
  return `Write the authentic, home-kitchen recipe for "${d.name}" (${d.cuisine || 'Indian'} cuisine${d.region ? ', ' + d.region : ''}) as made by popular, trusted cooks and food blogs, for a family meal-planning app in India.${old}
Rules:
- Ingredients: COMPLETE list (every spice, oil, garnish, water for cooking is not needed), quantities for ONE adult portion, in g, ml, pc, tsp or tbsp. Use plain lowercase names and these exact names when they apply: ${NAMES}. No brand names.
- Steps: detailed and in order, 8-16 steps for mains (fewer for simple sides/sauces). Each step one clear action with heat level, timing and the visual cue to look for (e.g. "until the oil separates"). Include marination, tempering, dum or resting where the dish needs it.
- prep: jobs to do ahead. S = Sunday batch prep (make masala paste, chop, grind batter), N = evening before (soak, marinate, thaw). Empty if none.
- Nutrition: realistic estimates per adult portion (protein, carbs, fibre in grams; kcal), and portion_g = weight of that cooked portion on the plate.
- tags: from the allowed list only (ck chicken, pn paneer, eg egg, fi fish/seafood, sp sprouts, tr treat/fried/rich, rh reheats well, sd south indian, nd north indian, kid kid-friendly, lt light, dn good for dinner, ir iron-rich, ca calcium-rich, bt batter-based, ap goes with appam, po potato).`;
}

async function run(db: any, jobId: number) {
  const { data: job } = await db.from('recipe_jobs').select('*').eq('id', jobId).single();
  const { data: d } = await db.from('dishes').select('*').eq('id', job.dish_id).single();
  if (!d) { await db.from('recipe_jobs').update({ status: 'failed', error: 'dish missing' }).eq('id', jobId); return { status: 'failed' } }
  await db.from('dishes').update({ detail_status: 'working' }).eq('id', d.id);
  try {
    const res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { Authorization: `Bearer ${OPENAI}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, input: prompt(d, job.mode), reasoning: { effort: 'low' }, text: { format: { type: 'json_schema', name: 'recipe', strict: true, schema } } }),
    });
    const body = await res.json(); if (!res.ok) throw new Error(body?.error?.message ?? 'OpenAI ' + res.status);
    const text = body.output_text ?? body.output?.flatMap((o: any) => o.content ?? []).find((c: any) => c.type === 'output_text')?.text;
    const r = JSON.parse(text);
    const ing = (r.ingredients || []).filter((i: any) => i.n && i.q > 0 && !/^(salt|water|oil|cooking oil)$/i.test(i.n.trim())).map((i: any) => ({ n: i.n.toLowerCase().trim(), q: Math.round(i.q * 100) / 100, u: i.u }));
    if (ing.length < 2 || (r.steps || []).length < 2) throw new Error('recipe came back too short');
    const steps = [...r.steps, ...(r.tips?.length ? r.tips.map((t: string) => 'Tip: ' + t) : [])];
    // keep the tags the planner relies on (sd/nd/basic/anchors) and add any the writer found
    const tags = [...new Set([...(d.tags || []), ...(r.tags || [])])];
    await db.from('dishes').update({ ingredients: ing, steps, prep: r.prep || [], protein: Math.round(r.protein), carbs: Math.round(r.carbs), fibre: Math.round(r.fibre), kcal: Math.round(r.kcal), portion_g: r.portion_g,
      time_min: r.time_min, serves_note: r.serves_note, tags, needs_check: false, detail_status: 'ready' }).eq('id', d.id);
    await db.from('recipe_jobs').update({ status: 'ready', error: null, updated_at: new Date().toISOString() }).eq('id', jobId);
    return { status: 'ready', name: d.name, steps: steps.length, ingredients: ing.length };
  } catch (e) {
    const msg = String((e as Error)?.message ?? e).slice(0, 400);
    await db.from('recipe_jobs').update({ status: 'failed', error: msg }).eq('id', jobId);
    await db.from('dishes').update({ detail_status: 'failed' }).eq('id', d.id);
    return { status: 'failed', error: msg };
  }
}

Deno.serve(async (req) => {
  if (!OPENAI) return json({ error: 'OPENAI_API_KEY is not set' }, 500);
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const given = req.headers.get('x-batch-secret');
  const { data: sec } = given ? await db.from('app_secrets').select('value').eq('key', 'photo_batch').maybeSingle() : { data: null };
  if (!given || !sec?.value || given !== sec.value) return json({ error: 'not allowed' }, 403);
  const body = await req.json().catch(() => ({}));
  if (body.job_id) return json(await run(db, body.job_id));
  const { data } = await db.rpc('claim_recipe_job');
  return data ? json(await run(db, data)) : json({ status: 'idle' });
});
