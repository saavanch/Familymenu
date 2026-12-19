// One-off/backfill: typical Bangalore retail prices for every ingredient the recipes use, so recipe and week costs work
// before a family scans its first bill. A family's own bill prices always win in the app. Batch secret only.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENAI = Deno.env.get('OPENAI_API_KEY');
const MODEL = Deno.env.get('TASTE_MODEL') ?? 'gpt-5.6-luna';
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const schema = { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false,
  required: ['ingredient', 'unit', 'price'], properties: { ingredient: { type: 'string' }, unit: { type: 'string', enum: ['kg', 'litre', 'piece'] },
    price: { type: 'number', description: 'typical rupees for 1 kg, 1 litre or 1 piece at a Bangalore supermarket or vegetable shop, mid-range brand' } } } } } };

Deno.serve(async (req) => {
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const given = req.headers.get('x-batch-secret');
  const { data: sec } = given ? await db.from('app_secrets').select('value').eq('key', 'photo_batch').maybeSingle() : { data: null };
  if (!given || !sec?.value || given !== sec.value) return json({ error: 'not allowed' }, 403);
  const [{ data: dishes }, { data: have }] = await Promise.all([db.from('dishes').select('ingredients').eq('scope', 'global'), db.from('ingredient_prices').select('ingredient')]);
  const done = new Set((have || []).map((r: any) => r.ingredient));
  const units: Record<string, string> = {}; for (const d of dishes || []) for (const i of d.ingredients || []) { const n = String(i.n).toLowerCase().trim(); if (!units[n]) units[n] = i.u }
  const todo = Object.keys(units).filter(n => !done.has(n) && !/^(water|salt)$/.test(n)).slice(0, 120);
  if (!todo.length) return json({ status: 'idle' });
  const res = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${OPENAI}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, reasoning: { effort: 'low' }, input: `Give typical December 2026 retail prices in Bangalore, India for these cooking ingredients. Use per kg for things bought by weight, per litre for liquids, per piece for things counted (eggs, coconuts, lemons, bread loaves, pav). The recipe app measures each in: ${todo.map(n => `${n} (${units[n]})`).join('; ')}`,
      text: { format: { type: 'json_schema', name: 'prices', strict: true, schema } } }) });
  const b = await res.json(); if (!res.ok) return json({ error: b?.error?.message }, 502);
  const t = b.output_text ?? b.output?.flatMap((o: any) => o.content ?? []).find((c: any) => c.type === 'output_text')?.text;
  const rows = (JSON.parse(t).items || []).filter((x: any) => todo.includes(String(x.ingredient).toLowerCase().trim()) && x.price > 0)
    .map((x: any) => ({ ingredient: String(x.ingredient).toLowerCase().trim(), unit: x.unit === 'piece' ? 'pc' : x.unit === 'litre' ? 'ml' : 'g', per_unit: x.unit === 'piece' ? x.price : x.price / 1000, updated_at: new Date().toISOString() }));
  if (rows.length) await db.from('ingredient_prices').upsert(rows);
  return json({ status: 'done', added: rows.length, left: Math.max(0, Object.keys(units).length - done.size - rows.length) });
});
