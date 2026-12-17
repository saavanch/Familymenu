// Makes one food photo with OpenAI in the house style: realistic, clean, fresh, cut out on a transparent background.
// Called by the app for one dish ({ job_id }), or in batches by the server with the x-batch-secret header.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENAI = Deno.env.get('OPENAI_API_KEY');
const MODEL = Deno.env.get('PHOTO_MODEL') ?? 'gpt-image-2.5-sunburst';
// Low quality keeps each photo cheap; the app never shows food larger than about 300px.
const SIZE = Deno.env.get('PHOTO_SIZE') ?? '1024x1024'; // smallest size the model accepts
const QUALITY = Deno.env.get('PHOTO_QUALITY') ?? 'low';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-batch-secret' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const STYLE = `Realistic, appetising food photograph, clean and fresh, like a premium recipe app.
One single serving, three-quarter view from slightly above, the whole dish and its vessel fully in frame and centred with a little space around it.
Soft natural daylight, gentle highlights, true-to-life colours, crisp detail on the food, garnish fresh and neat.
Isolated cutout: transparent background, no table, no cloth, no props, no cast shadow, no hands, no text, no logos.`;

function promptFor(job: any, item: any): string {
  if (job.kind === 'fruit') return `${STYLE}\nSubject: a fresh serving of ${item.name} — whole pieces plus a few cut pieces showing the inside, arranged in a small simple white ceramic bowl.`;
  if (job.kind === 'drink') return `${STYLE}\nSubject: ${item.name}, served in a clear glass or the cup it is traditionally served in. Ingredients: ${(item.ingredients ?? []).map((i: any) => i.n ?? i).join(', ')}.`;
  const ing = (item.ingredients ?? []).map((i: any) => i.n).filter(Boolean).slice(0, 10).join(', ');
  return `${STYLE}\nSubject: ${item.name}${item.cuisine ? ` (${item.cuisine} home cooking)` : ''}, an everyday home-style Indian family dish, plated the way it is traditionally served (steel or ceramic bowl, plate, kadai, banana leaf or basket as fits the dish). Main ingredients: ${ing}.${item.chutneys?.length ? ` A small katori of ${item.chutneys[0]} beside it.` : ''}`;
}

async function openai(prompt: string, ref?: Blob, size = SIZE): Promise<Uint8Array> {
  let res: Response;
  if (ref) {
    const fd = new FormData();
    fd.append('model', MODEL); fd.append('prompt', `${prompt}\nUse the attached photo as the reference for what this dish looks like; redraw it in the style above.`);
    fd.append('image', ref, 'reference.png'); fd.append('background', 'transparent'); fd.append('output_format', 'png'); fd.append('size', size); fd.append('quality', QUALITY);
    res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${OPENAI}` }, body: fd });
  } else {
    res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST', headers: { Authorization: `Bearer ${OPENAI}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, prompt, background: 'transparent', output_format: 'png', size, quality: QUALITY, n: 1 }),
    });
  }
  const body = await res.json();
  if (!res.ok && size !== '1024x1024' && /size/i.test(body?.error?.message ?? '')) return openai(prompt, ref, '1024x1024');
  if (!res.ok) throw new Error(body?.error?.message ?? `OpenAI ${res.status}`);
  return Uint8Array.from(atob(body.data[0].b64_json), (c) => c.charCodeAt(0));
}

async function run(db: any, jobId: string) {
  const { data: job } = await db.from('photo_jobs').select('*').eq('id', jobId).single();
  if (!job || job.status === 'ready') return { id: jobId, status: job?.status ?? 'missing' };
  await db.from('photo_jobs').update({ status: 'working', error: null }).eq('id', jobId);
  const table = job.kind === 'dish' ? 'dishes' : job.kind === 'fruit' ? (job.family_id ? 'fruits' : 'starter_fruits') : (job.family_id ? 'drinks' : 'starter_drinks');
  if (job.kind === 'dish') await db.from('dishes').update({ photo_status: 'working' }).eq('id', job.ref_id);
  try {
    const { data: item } = await db.from(table).select('*').eq('id', job.ref_id).single();
    if (!item) throw new Error('item not found');
    let ref: Blob | undefined;
    if (job.reference_path) { const { data } = await db.storage.from('uploads').download(job.reference_path); ref = data ?? undefined; }
    const png = await openai(promptFor(job, item), ref);
    // the photo (transparent, for the app) + a 384px copy for lists
    const img = await Image.decode(png);
    const smallPng = await (img.width > 384 ? img.clone().resize(384, Image.RESIZE_AUTO) : img.clone()).encode(2);
    const thumb = await img.clone().resize(160, Image.RESIZE_AUTO).encode(3);
    const base = `${job.family_id ?? 'starter'}/${job.kind}/${job.ref_id}-${Date.now()}`;
    for (const [p, b] of [[`${base}.png`, png], [`${base}-384.png`, smallPng]] as const) {
      const { error } = await db.storage.from('photos').upload(p, b, { contentType: 'image/png', upsert: true, cacheControl: '31536000' });
      if (error) throw error;
    }
    const url = db.storage.from('photos').getPublicUrl(`${base}.png`).data.publicUrl;
    let b64 = ''; for (const c of thumb) b64 += String.fromCharCode(c);
    await db.from(table).update(job.kind === 'dish' ? { photo_url: url, photo_status: 'ready' } : { photo_url: url }).eq('id', job.ref_id);
    await db.from('photo_jobs').update({ status: 'ready', photo_url: url, thumb: `data:image/png;base64,${btoa(b64)}` }).eq('id', jobId);
    return { id: jobId, status: 'ready', url };
  } catch (e) {
    const msg = String((e as Error)?.message ?? e).slice(0, 500);
    await db.from('photo_jobs').update({ status: 'failed', error: msg }).eq('id', jobId);
    if (job.kind === 'dish') await db.from('dishes').update({ photo_status: 'failed' }).eq('id', job.ref_id);
    return { id: jobId, status: 'failed', error: msg };
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!OPENAI) return json({ error: 'OPENAI_API_KEY is not set' }, 500);
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));

  // server batch: process one queued job (called many times in parallel)
  const given = req.headers.get('x-batch-secret');
  const { data: sec } = given ? await db.from('app_secrets').select('value').eq('key', 'photo_batch').maybeSingle() : { data: null };
  if (given && sec?.value && given === sec.value) {
    if (body.job_id) return json(await run(db, body.job_id));
    const { data } = await db.rpc('claim_photo_job');
    return data ? json(await run(db, data)) : json({ status: 'idle' });
  }

  // app request: a signed-in member asks for a photo of one of their family's dishes
  const jwt = req.headers.get('Authorization')?.replace('Bearer ', '');
  const { data: u } = await db.auth.getUser(jwt ?? '');
  if (!u?.user) return json({ error: 'sign in first' }, 401);
  const { dish_id, reference_path } = body;
  const { data: dish } = await db.from('dishes').select('id, name, family_id, scope').eq('id', dish_id).single();
  if (!dish) return json({ error: 'dish not found' }, 404);
  const fam = dish.family_id;
  const { data: mem } = fam ? await db.from('memberships').select('role').eq('family_id', fam).eq('user_id', u.user.id).maybeSingle() : { data: null };
  const { data: sa } = await db.from('platform_admins').select('user_id').eq('user_id', u.user.id).maybeSingle();
  if (!mem && !sa) return json({ error: 'not allowed' }, 403);
  if (!sa) {
    const since = new Date(Date.now() - 86400000).toISOString();
    const { count } = await db.from('photo_jobs').select('id', { count: 'exact', head: true }).eq('family_id', fam).gte('created_at', since);
    if ((count ?? 0) >= 20) return json({ error: 'daily photo limit reached (20 a day per family)' }, 429);
  }
  if (reference_path && !String(reference_path).startsWith(`${fam}/`)) return json({ error: 'reference must be in your family folder' }, 400);
  const { data: job, error } = await db.from('photo_jobs').insert({ kind: 'dish', ref_id: dish.id, family_id: fam, name: dish.name, reference_path: reference_path ?? null, requested_by: u.user.id }).select('id').single();
  if (error) return json({ error: error.message }, 500);
  await db.from('dishes').update({ photo_status: 'queued' }).eq('id', dish.id);
  return json(await run(db, job.id));
});
