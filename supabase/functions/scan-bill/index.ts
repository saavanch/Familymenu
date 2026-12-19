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

const schema = { type: 'object', additionalProperties: false, required: ['readable', 'store', 'date', 'printed_items', 'printed_total', 'items'], properties: {
  readable: { type: 'boolean', description: 'false if this is not a readable shopping bill or receipt' },
  store: { type: 'string', description: 'shop or app name, e.g. DMart, BigBasket, Blinkit, Reliance Fresh; empty if unknown' },
  date: { type: 'string', description: 'bill date as YYYY-MM-DD, empty if not shown' },
  printed_items: { type: 'integer', description: 'number of item lines the bill itself says (e.g. "Items: 58"); 0 if not printed' },
  printed_total: { type: 'number', description: 'grand total the bill prints (amount paid); 0 if not shown' },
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
Read each line exactly as printed. Do not swap in a different product: if you are unsure what an abbreviation means, keep the printed words as the product (e.g. "AL NAJUB KIMIA" → brand Al Najub, product "Kimia Dates" only if you know it; otherwise "Kimia"). Read each line on its own: the product must come from that line's own words, never from a neighbouring line. Short forms like REF (refined), IODI (iodised), POWD (powder) are common.
Also give printed_items and printed_total from the bill; every purchased line (food and non-food) must be listed so the count and values add up.
Known ingredient names: ${known}`;
  const pics = images.map(u => ({ type: 'input_image', image_url: u, detail: 'high' }));
  const ask = async (extra: string) => { const res = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${OPENAI}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, reasoning: { effort: 'medium' }, input: [{ role: 'user', content: [{ type: 'input_text', text: prompt + extra }, ...pics] }],
        text: { format: { type: 'json_schema', name: 'bill', strict: true, schema } } }) });
    const b = await res.json(); if (!res.ok) throw new Error(b?.error?.message ?? 'could not read the bill');
    const t = b.output_text ?? b.output?.flatMap((o: any) => o.content ?? []).find((c: any) => c.type === 'output_text')?.text; return JSON.parse(t) };
  let r: any;
  try { r = await ask('');
    // self-check against the bill's own count and total; one careful second read if they don't add up
    const sum = (x: any) => (x.items || []).reduce((a: number, i: any) => a + (+i.total_price || 0), 0);
    const off = (x: any) => (x.printed_items > 0 && Math.abs((x.items || []).length - x.printed_items) > 0) || (x.printed_total > 0 && Math.abs(sum(x) - x.printed_total) > Math.max(2, x.printed_total * .01));
    if (r.readable && off(r)) { const r2 = await ask(`\nA first reading found ${(r.items || []).length} lines adding up to ₹${sum(r).toFixed(2)}, but the bill says ${r.printed_items || '?'} items and a total of ₹${r.printed_total || '?'}. Lines were missed or misread. Read the whole bill again slowly, line by line, top to bottom, and return the complete corrected list.\nFirst reading: ${JSON.stringify(r.items).slice(0, 12000)}`);
      const err = (x: any) => Math.abs((x.items || []).length - (x.printed_items || (x.items || []).length)) + Math.abs(sum(x) - (x.printed_total || sum(x))) / 50;
      if (r2.readable && err(r2) <= err(r)) r = r2 }
  } catch (e) { await db.storage.from('uploads').remove(paths); return json({ error: (e as Error).message || 'could not read the bill' }, 502) }
  await db.storage.from('uploads').remove(paths); // the photos are only needed for this read
  await db.from('events').insert({ family_id, user_id: u.user.id, type: 'bill.scanned', payload: { store: r.store, items: r.items?.length || 0 } });
  if (!r.readable) return json({ error: "That photo doesn't look like a readable bill. Try a flat, well-lit photo of the whole bill." }, 422);

  const food = (r.items || []).filter((i: any) => i.is_food && i.product);
  const bought = /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : new Date().toISOString().slice(0, 10);
  const out = [];
  // flag lines where the product name shares nothing with what is printed, so the family can check them
  const words = (x: string) => x.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length >= 3);
  const unsure = (i: any) => { const line = String(i.line || '').toLowerCase(); const flat = line.replace(/[^a-z]/g, '');
    const brandW = words(String(i.brand || '')); const toks = line.replace(/[^a-z ]/g, ' ').split(/\s+/).filter(t => t.length >= 2 && !brandW.some(b => b.startsWith(t) || t.startsWith(b.slice(0, 4))));
    const syn: Record<string, string> = { hing: 'asafoetida', haldi: 'turmeric', jeera: 'cumin', dhaniya: 'coriander', atta: 'wheat', rava: 'semolina', sooji: 'semolina', suji: 'semolina', mirchi: 'chilli', elaichi: 'cardamom', gud: 'jaggery', dahi: 'curd', arhar: 'toor', tur: 'toor', methi: 'fenugreek', rai: 'mustard', sarson: 'mustard', chawal: 'rice', namak: 'salt', shakkar: 'sugar', cheeni: 'sugar', ghee: 'ghee', besan: 'gram' };
    const pw = words(String(i.product)); if (!pw.length) return false; if (Object.entries(syn).some(([h, e]) => toks.includes(h) && pw.some(w => w.startsWith(e.slice(0, 4))))) return false;
    // the product (not just the brand) must show up in its own printed line
    return !pw.some(w => flat.includes(w.slice(0, 3)) || toks.some(t => w.startsWith(t))) };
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
    out.push({ line: i.line, unsure: unsure(i), product: name, brand, ingredient: ing, count, pack_qty: +i.pack_qty || 0, unit: i.pack_unit, qty, price: +i.total_price || 0, product_id: p?.id ?? null,
      image_url: p?.image_url ?? null, status: p?.status ?? 'enriching', health: p?.health ?? null, nutriscore: p?.nutriscore ?? null });
  }
  return json({ store: r.store, date: bought, skipped: (r.items || []).length - food.length, printed_items: r.printed_items || 0, printed_total: r.printed_total || 0, read_total: (r.items || []).reduce((a: number, i: any) => a + (+i.total_price || 0), 0), items: out });
});
