// Reads a photo of a shopping bill and returns the food items on it: product, brand, how many, pack size and price.
// Non-food lines (soap, bags, delivery fees) are dropped. New products go into the shared library and get their details
// (photo, health, ingredients) filled in the background by enrich-product. Prices are saved for the family only.
// The family uploads the photo(s) to uploads/<family_id>/..., then calls this with { family_id, paths } — a long bill comes as
// several overlapping parts (top to bottom), read together as one bill.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENAI = Deno.env.get('OPENAI_API_KEY');
const MODEL = Deno.env.get('SCAN_MODEL') ?? 'gpt-5.6-luna';
const DAILY = 15;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const schema = { type: 'object', additionalProperties: false, required: ['readable', 'store', 'date', 'items'], properties: {
  readable: { type: 'boolean', description: 'false if this is not a readable shopping bill or receipt' },
  store: { type: 'string', description: 'shop or app name, e.g. DMart, BigBasket, Blinkit, Reliance Fresh; empty if unknown' },
  date: { type: 'string', description: 'bill date as YYYY-MM-DD, empty if not shown' },
  items: { type: 'array', items: { type: 'object', additionalProperties: false,
    required: ['line', 'is_food', 'product', 'brand', 'ingredient', 'count', 'pack_qty', 'pack_unit', 'total_price'], properties: {
      line: { type: 'string', description: 'the item text as printed' },
      is_food: { type: 'boolean', description: 'true only for food and cooking ingredients (groceries, vegetables, fruit, dairy, meat, spices, oils, snacks, drinks); false for cleaning, personal care, bags, fees, discounts' },
      product: { type: 'string', description: 'clean product name without the brand, e.g. "Toor Dal", "Basmati Rice", "Full Cream Milk"' },
      brand: { type: 'string', description: 'brand if printed or obvious (Aashirvaad, Tata Sampann, Amul, Nandini, MTR, Everest); empty for loose produce' },
      ingredient: { type: 'string', description: 'the plain lowercase cooking ingredient it is, using a name from the known list when one fits (e.g. "toor dal", "rice", "milk", "onion")' },
      count: { type: 'number', description: 'how many packs or pieces were bought (1 if not shown)' },
      pack_qty: { type: 'number', description: 'size of ONE pack in pack_unit, e.g. 1000 for 1 kg, 500 for 500 ml, 6 for a 6-egg tray; for loose items sold by weight, the weight bought' },
      pack_unit: { type: 'string', enum: ['g', 'ml', 'pc'] },
      total_price: { type: 'number', description: 'rupees paid for this line after discount (0 if not readable)' } } } } } };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!OPENAI) return json({ error: 'Bill scanning is not set up yet' }, 500);
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const { data: u } = await db.auth.getUser(req.headers.get('Authorization')?.replace('Bearer ', '') ?? '');
  if (!u?.user) return json({ error: 'sign in first' }, 401);
  const body0 = await req.json().catch(() => ({})); const family_id = body0.family_id;
  const paths: string[] = (Array.isArray(body0.paths) ? body0.paths : body0.path ? [body0.path] : []).slice(0, 8).map(String);
  if (!family_id || !paths.length || paths.some(p => !p.startsWith(`${family_id}/`))) return json({ error: 'bad request' }, 400);
  const { data: mem } = await db.from('memberships').select('role').eq('family_id', family_id).eq('user_id', u.user.id).eq('status', 'active').maybeSingle();
  if (!mem) return json({ error: 'not allowed' }, 403);
  const since = new Date(Date.now() - 86400000).toISOString();
  const { count } = await db.from('events').select('id', { count: 'exact', head: true }).eq('family_id', family_id).eq('type', 'bill.scanned').gte('at', since);
  if ((count ?? 0) >= DAILY) return json({ error: `You can scan ${DAILY} bills a day. Try again tomorrow.` }, 429);

  const images: string[] = [];
  for (const path of paths) { const { data: blob, error: dlErr } = await db.storage.from('uploads').download(path);
    if (dlErr || !blob) { await db.storage.from('uploads').remove(paths); return json({ error: 'could not read the photo' }, 400) }
    const bytes = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    images.push(`data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`) }
  // the names the app already uses, so "Tata Sampann Arhar Dal 1kg" becomes "toor dal"
  const { data: dishes } = await db.from('dishes').select('ingredients').eq('scope', 'global');
  const known = [...new Set((dishes || []).flatMap((d: any) => (d.ingredients || []).map((i: any) => String(i.n).toLowerCase())))].sort().join(', ');
  const prompt = `You read photo(s) of an Indian grocery bill or receipt (printed, app screenshot or handwritten) for a family meal-planning app.
List every purchased line. Mark is_food false for anything that is not food or a cooking ingredient. Expand short forms (e.g. "TS ARHAR DAL 1KG" → Tata Sampann, Toor Dal, 1000 g).
Bills differ by shop: DMart and supermarket receipts (HSN, Particulars, Qty, Rate, Value columns, grouped by GST rate), BigBasket/Blinkit/Instamart/Zepto/Amazon order screenshots, local kirana bills. Use the line value actually paid (after discount), not MRP. Ignore totals, GST breakups, savings and payment lines.
${images.length > 1 ? `These ${images.length} images are consecutive parts of ONE long bill, from top to bottom, and neighbouring parts overlap by a few lines: list each purchased line only once.` : ''}
Known ingredient names: ${known}`;
  const res = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${OPENAI}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, reasoning: { effort: 'low' }, input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }, ...images.map(u => ({ type: 'input_image', image_url: u, detail: 'high' }))] }],
      text: { format: { type: 'json_schema', name: 'bill', strict: true, schema } } }) });
  const body = await res.json();
  await db.storage.from('uploads').remove(paths); // the photos are only needed for this read
  if (!res.ok) return json({ error: body?.error?.message ?? 'could not read the bill' }, 502);
  const text = body.output_text ?? body.output?.flatMap((o: any) => o.content ?? []).find((c: any) => c.type === 'output_text')?.text;
  let r: any; try { r = JSON.parse(text) } catch { return json({ error: 'could not read the bill' }, 502) }
  await db.from('events').insert({ family_id, user_id: u.user.id, type: 'bill.scanned', payload: { store: r.store, items: r.items?.length || 0 } });
  if (!r.readable) return json({ error: "That photo doesn't look like a readable bill. Try a flat, well-lit photo of the whole bill." }, 422);

  const food = (r.items || []).filter((i: any) => i.is_food && i.product);
  const bought = /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : new Date().toISOString().slice(0, 10);
  const out = [];
  for (const i of food) {
    const name = String(i.product).trim().slice(0, 120), brand = String(i.brand || '').trim().slice(0, 80) || null, ing = String(i.ingredient || i.product).toLowerCase().trim().slice(0, 60);
    // find or add the product in the shared library
    let q = db.from('products').select('id,name,brand,image_url,nutriscore,nova,health,health_notes,status,pack_qty,pack_unit').ilike('name', name);
    q = brand ? q.ilike('brand', brand) : q.is('brand', null);
    let { data: p } = await q.limit(1).maybeSingle();
    if (!p) { const ins = await db.from('products').insert({ name, brand, ingredient: ing, pack_qty: i.pack_qty || null, pack_unit: i.pack_unit, source: 'bill', status: 'enriching', created_by: u.user.id })
        .select('id,name,brand,image_url,nutriscore,nova,health,health_notes,status,pack_qty,pack_unit').single(); p = ins.data }
    const count = Math.max(1, +i.count || 1), qty = (+i.pack_qty || 0) * count;
    if (qty > 0 && +i.total_price > 0) await db.from('family_prices').insert({ family_id, product_id: p?.id ?? null, ingredient: ing, qty, unit: i.pack_unit, price: +i.total_price, store: String(r.store || '').slice(0, 60) || null, bought_on: bought, created_by: u.user.id });
    out.push({ line: i.line, product: name, brand, ingredient: ing, count, pack_qty: +i.pack_qty || 0, unit: i.pack_unit, qty, price: +i.total_price || 0, product_id: p?.id ?? null,
      image_url: p?.image_url ?? null, status: p?.status ?? 'enriching', health: p?.health ?? null, nutriscore: p?.nutriscore ?? null });
  }
  return json({ store: r.store, date: bought, skipped: (r.items || []).length - food.length, items: out });
});
