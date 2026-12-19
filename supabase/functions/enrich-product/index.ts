// Fills in a product's details in the background: photo, Nutri-Score, NOVA group, ingredients and pack size from
// Open Food Facts (open data; photos CC BY-SA, credited in the app), and an AI estimate where Open Food Facts has nothing.
// Called every minute by the queue (x-batch-secret), one job per call. When a family's last job finishes it gets a notification.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENAI = Deno.env.get('OPENAI_API_KEY');
const MODEL = Deno.env.get('TASTE_MODEL') ?? 'gpt-5.6-luna';
const UA = 'FamilyMenu/1.0 (https://saavanch.github.io/Familymenu/)';
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const fromScore = (ns?: string | null, nova?: number | null) => ns ? Math.max(0, Math.min(100, ({ a: 90, b: 75, c: 55, d: 38, e: 22 } as any)[ns] - (nova === 4 ? 12 : nova === 1 ? -5 : 0))) : null;

async function off(name: string, brand: string | null) {
  const q = encodeURIComponent([brand, name].filter(Boolean).join(' '));
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=8&tagtype_0=countries&tag_contains_0=contains&tag_0=india&fields=code,product_name,brands,quantity,image_front_url,image_front_small_url,nutriscore_grade,nova_group,ingredients_text_en,ingredients_text,categories_tags`;
  const r = await fetch(url, { headers: { 'User-Agent': UA } }); if (!r.ok) return null;
  const d = await r.json(); const words = norm(name).split(' ').filter(w => w.length > 2); const b = brand ? norm(brand) : '';
  let best: any = null, bestS = 0;
  for (const p of d.products || []) { const pn = norm(p.product_name || ''), pb = norm(p.brands || ''); if (!pn) continue;
    let s = words.filter(w => pn.includes(w)).length / Math.max(1, words.length); if (b) s += pb.includes(b.split(' ')[0]) ? .6 : -.4; if (p.image_front_url) s += .1;
    if (s > bestS) { bestS = s; best = p } }
  return bestS >= (brand ? 1.1 : .75) ? best : null;
}

const aiSchema = { type: 'object', additionalProperties: false, required: ['category', 'health', 'notes', 'ingredient'], properties: {
  category: { type: 'string', enum: ['vegetables', 'fruit', 'grains', 'pulses', 'dairy', 'meat & fish', 'spices', 'oils & fats', 'snacks', 'drinks', 'sweets', 'other'] },
  health: { type: 'integer', description: '0-100: 90 whole fresh food, 75 minimally processed, 55 everyday, 35 eat in moderation, 20 ultra-processed/sugary' },
  notes: { type: 'array', items: { type: 'string' }, description: 'one to three very short plain reasons, e.g. "Whole grain", "High in sugar", "Ultra-processed"' },
  ingredient: { type: 'string', description: 'plain lowercase cooking ingredient name' } } };
async function ai(name: string, brand: string | null) {
  if (!OPENAI) return null;
  const r = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${OPENAI}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, reasoning: { effort: 'low' }, input: `Indian grocery product: "${[brand, name].filter(Boolean).join(' ')}". Classify it and rate how healthy it is for everyday family cooking.`,
      text: { format: { type: 'json_schema', name: 'product', strict: true, schema: aiSchema } } }) });
  const b = await r.json(); if (!r.ok) return null;
  const t = b.output_text ?? b.output?.flatMap((o: any) => o.content ?? []).find((c: any) => c.type === 'output_text')?.text; try { return JSON.parse(t) } catch { return null }
}

Deno.serve(async (req) => {
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const given = req.headers.get('x-batch-secret');
  const { data: sec } = given ? await db.from('app_secrets').select('value').eq('key', 'photo_batch').maybeSingle() : { data: null };
  if (!given || !sec?.value || given !== sec.value) return json({ error: 'not allowed' }, 403);
  const { data: jobId } = await db.rpc('claim_product_job'); if (!jobId) return json({ status: 'idle' });
  const { data: job } = await db.from('product_jobs').select('*').eq('id', jobId).single();
  const { data: p } = await db.from('products').select('*').eq('id', job.product_id).single();
  try {
    if (!p) throw new Error('product missing');
    const patch: Record<string, unknown> = { status: 'ready', updated_at: new Date().toISOString() };
    const o = await off(p.name, p.brand).catch(() => null);
    if (o) { Object.assign(patch, { barcode: o.code || null, image_url: o.image_front_url || o.image_front_small_url || null, image_credit: o.image_front_url ? 'Photo: Open Food Facts contributors (CC BY-SA)' : null,
      nutriscore: ['a', 'b', 'c', 'd', 'e'].includes(o.nutriscore_grade) ? o.nutriscore_grade : null, nova: [1, 2, 3, 4].includes(+o.nova_group) ? +o.nova_group : null,
      ingredients_text: (o.ingredients_text_en || o.ingredients_text || '').slice(0, 2000) || null, source: p.source === 'user' || p.source === 'bill' ? p.source : 'off' }) }
    const h = fromScore(patch.nutriscore as string, patch.nova as number);
    if (h != null) { patch.health = h; patch.health_notes = [`Nutri-Score ${String(patch.nutriscore).toUpperCase()}`, ...(patch.nova === 4 ? ['Ultra-processed'] : patch.nova === 1 ? ['Unprocessed'] : [])] }
    else { const a = await ai(p.name, p.brand); if (a) { patch.health = Math.max(0, Math.min(100, a.health)); patch.health_notes = (a.notes || []).slice(0, 3); patch.category = a.category; if (!p.ingredient) patch.ingredient = a.ingredient } }
    await db.from('products').update(patch).eq('id', p.id);
    await db.from('product_jobs').update({ status: 'ready', updated_at: new Date().toISOString() }).eq('id', jobId);
  } catch (e) {
    await db.from('products').update({ status: 'failed' }).eq('id', job.product_id);
    await db.from('product_jobs').update({ status: 'failed', error: String((e as Error).message).slice(0, 300) }).eq('id', jobId);
  }
  // last one for this family? tell them
  if (job.family_id) { const { count } = await db.from('product_jobs').select('id', { count: 'exact', head: true }).eq('family_id', job.family_id).in('status', ['queued', 'working']);
    if (!count) { const since = new Date(Date.now() - 3 * 3600e3).toISOString(); const { count: done } = await db.from('product_jobs').select('id', { count: 'exact', head: true }).eq('family_id', job.family_id).eq('status', 'ready').gte('updated_at', since);
      await db.from('notifications').insert({ family_id: job.family_id, kind: 'products', title: 'Product details are ready', body: `Photos, health ratings and pack sizes are in for ${done || 1} product${done === 1 ? '' : 's'}. Open the Pantry to see them.`, link: 'pantry', dedupe: 'products-' + new Date().toISOString().slice(0, 16) }) } }
  return json({ status: 'done', job: jobId });
});
