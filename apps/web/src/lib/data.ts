import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient, QueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { generate, DEFAULT_SETTINGS, dishLevel, type Diet, type Prices, addDays, dayNum, skipWeights, type Skips, type Dish, type Fruit, type Drink, type Library, type Plan, type Settings, type PlanInput } from '@family-menu/planner';

/* ---------- row types ---------- */
export interface Family { id: string; name: string; timezone: string; locale: string; primary_admin_id: string; referral_code: string }
export interface Membership { family_id: string; role: 'admin' | 'user'; families: Family }
export interface WeekRow { id: string; family_id: string; week_start: string; status: 'draft' | 'saved'; regen_count: number; swap_count: number; plan: Plan; locks: string[]; version: number; updated_by: string | null }
export interface DinerRow { id: string; label: string; age: number; is_adult: boolean; portion_weight: number; sort: number; user_id: string | null; diet?: Diet | null }
export interface PantryRow { id: string; name: string; unit: 'g' | 'ml' | 'pc' | 'tsp'; qty: number; low_at: number; updated_at: string }
export interface SkipRow { diner_id: string; day: string; slot: string }
export interface FamilyData {
  settingsRow: any; settings: Settings; diners: DinerRow[]; lib: Library; prices: Prices; paid: { ingredient: string; qty: number; unit: string; price: number; store: string | null; bought_on: string }[]; fits: (id: string) => boolean; mine: { has: (id: string) => boolean; curated: boolean }; stateOff: string[]; dishRows: Record<string, { rowId: string; scope: string; origin: string | null; owner: string | null }>;
  fruitRows: Fruit[]; drinkRows: Drink[]; weeks: Record<string, WeekRow>; flags: Record<string, any>;
  pantry: PantryRow[]; favs: { diner_id: string; dish_id: string }[]; skips: SkipRow[]; cooked: Set<string>; superAdmin: boolean;
}
/** What is fetched and cached on the device: plain JSON only (no functions or Sets), so it survives being saved for offline use. */
export type FamilyRaw = Omit<FamilyData, 'lib' | 'cooked' | 'settings' | 'mine' | 'fits'> & { lib: Omit<Library, 'enabled'>; off: string[]; cooked: string[]; mine: string[]; stateOff: string[] };
const hydrated = new WeakMap<object, FamilyData>();
/** Rebuild the runtime view (rotation check, cooked days, planner settings) from the cached JSON. */
export function hydrate(raw: FamilyRaw): FamilyData {
  const hit = hydrated.get(raw); if (hit) return hit;
  const off = new Set(Array.isArray(raw.off) ? raw.off : []);
  const prof = raw.settingsRow?.profile || {}; const taste = raw.settingsRow?.taste || {};
  // the family's food rules and the cook's "rather not" list take dishes out of rotation (not out of the library)
  for (const d of Object.values(raw.lib.dishes)) if (breaksRules(d, prof)) off.add(d.id);
  for (const id of taste.avoid || []) if (!(raw.favs || []).some(f => f.dish_id === id)) off.add(id);
  const fits = (id: string) => !off.has(id) && !off.has(raw.dishRows[id]?.rowId);
  // My recipes: once a family has its own list, the planner and swaps only use dishes on it (fruits and drinks keep their own on/off)
  const mine = new Set(Array.isArray(raw.mine) ? raw.mine : []); const curated = !!raw.settingsRow?.curated;
  const stOff = new Set(Array.isArray(raw.stateOff) ? raw.stateOff : []);
  const isMine = (id: string) => { const d = raw.lib.dishes[id]; if (!d) return true; if (d.custom) return !stOff.has(raw.dishRows[id]?.rowId); return curated ? mine.has(id) : !stOff.has(raw.dishRows[id]?.rowId || id) };
  const lib: Library = { ...raw.lib, enabled: (id: string) => fits(id) && isMine(id) };
  const fd: FamilyData = { ...raw, lib, fits, mine: { has: isMine, curated }, cooked: new Set(Array.isArray(raw.cooked) ? raw.cooked : []), settings: toSettings(raw.settingsRow, raw.diners), pantry: raw.pantry || [], favs: raw.favs || [], skips: raw.skips || [], superAdmin: !!raw.superAdmin };
  hydrated.set(raw, fd); return fd;
}

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, gcTime: 1000 * 60 * 60 * 24 * 7, retry: 1, networkMode: 'offlineFirst' } } });

/* ---------- mapping ---------- */
const toDish = (r: any): Dish => ({ id: r.origin_id && r.scope === 'family' ? r.origin_id : r.id, name: r.name, type: r.type, goes: r.goes, p: +r.protein, c: +r.carbs, f: +r.fibre, tags: r.tags || [], chut: r.chutneys || [],
  ing: r.ingredients || [], prep: r.prep || [], steps: r.steps || [], chk: r.needs_check, custom: r.scope === 'family', core: !!r.core, parts: r.parts || [], owner: r.owner_user_id, cuisine: r.cuisine || '', region: r.region || '', portionG: r.portion_g, kcal: r.kcal, timeMin: r.time_min, serves: r.serves_note, photo: r.photo_url, photoStatus: r.photo_status, submission: r.submission_status });
export function toSettings(s: any, diners: DinerRow[]): Settings {
  if (!s) return DEFAULT_SETTINGS;
  return { diners: diners.map(d => ({ label: d.label, age: d.age, w: +d.portion_weight, adult: d.is_adult, diet: d.diet || s.profile?.diet || undefined })), dinnerShare: +s.dinner_share, treatCap: s.treat_cap, anchors: s.anchors, startRice: s.start_rice,
    targets: s.targets, recencyWindowDays: s.recency_window_days, historyWeeks: s.history_weeks };
}

async function must<T>(p: PromiseLike<{ data: T | null; error: any }>): Promise<T> { const { data, error } = await p; if (error) throw error; return data as T }

export async function loadFamily(fid: string): Promise<FamilyRaw> {
  const [settingsRow, diners, dishes, state, fruits, drinks, weeks, flagRows] = await Promise.all([
    must(supabase.from('family_settings').select('*').eq('family_id', fid).maybeSingle()),
    must(supabase.from('diners').select('*').eq('family_id', fid).order('sort')),
    must(supabase.from('dishes').select('*').or(`scope.eq.global,family_id.eq.${fid}`)),
    must(supabase.from('dish_state').select('dish_id,enabled').eq('family_id', fid)),
    must(supabase.from('fruits').select('*').eq('family_id', fid).order('sort')),
    must(supabase.from('drinks').select('*').eq('family_id', fid).order('sort')),
    must(supabase.from('weeks').select('*').eq('family_id', fid).order('week_start', { ascending: false }).limit(30)),
    must(supabase.from('feature_flags').select('key,scope,family_id,value'))
  ]);
  const since = addDays(new Date().toISOString().slice(0, 10), -21);
  const [pantry, favs, skips, cooked, sa] = await Promise.all([
    must(supabase.from('pantry_items').select('id,name,unit,qty,low_at,updated_at').eq('family_id', fid).order('name')),
    must(supabase.from('favourites').select('diner_id,dish_id').eq('family_id', fid)),
    must(supabase.from('skips').select('diner_id,day,slot').eq('family_id', fid).gte('day', since)),
    must(supabase.from('cooked_days').select('day').eq('family_id', fid).gte('day', since)),
    supabase.rpc('is_super_admin')
  ]);
  const dishMap: Record<string, Dish> = {}; const dishRows: FamilyData['dishRows'] = {};
  for (const r of (dishes as any[]).filter(r => r.scope === 'global')) { dishMap[r.id] = toDish(r); dishRows[r.id] = { rowId: r.id, scope: 'global', origin: null, owner: null } }
  for (const r of (dishes as any[]).filter(r => r.scope === 'family' && r.family_id === fid)) { const d = toDish(r); if (!d.photo && dishMap[d.id]) d.photo = dishMap[d.id].photo; dishMap[d.id] = d; dishRows[d.id] = { rowId: r.id, scope: 'family', origin: r.origin_id, owner: r.owner_user_id } }
  const off = new Set((state as any[]).filter(s => !s.enabled).map(s => s.dish_id));
  const byRow: Record<string, string> = {}; for (const [id, m] of Object.entries(dishRows)) byRow[m.rowId] = id;
  const mineIds = (state as any[]).filter(s => s.enabled && byRow[s.dish_id]).map(s => byRow[s.dish_id]);
  const [stRows, typ, fp] = await Promise.all([Promise.all([supabase.from('starter_fruits').select('id,photo_url'), supabase.from('starter_drinks').select('id,photo_url')]),
    supabase.from('ingredient_prices').select('ingredient,unit,per_unit'), supabase.from('family_prices').select('ingredient,qty,unit,price,store,bought_on').eq('family_id', fid).order('bought_on', { ascending: true }).limit(2000)]);
  // what things cost: typical prices first, then what this family actually paid (latest bill wins)
  const prices: Prices = {}; for (const r of (typ.data || []) as any[]) prices[r.ingredient] = { u: r.unit, per: +r.per_unit };
  for (const r of (fp.data || []) as any[]) if (+r.qty > 0) prices[String(r.ingredient).toLowerCase()] = { u: r.unit, per: +r.price / +r.qty };
  const stP: Record<string, string> = {}; for (const r of stRows) for (const x of (r.data ?? []) as any[]) if (x.photo_url) stP[x.id] = x.photo_url;
  const fr: Fruit[] = (fruits as any[]).map(r => ({ id: r.id, name: r.name, p: +r.protein, c: +r.carbs, f: +r.fibre, q: +r.quantity, u: r.unit, enabled: r.enabled, photo: r.photo_url ?? stP[r.starter_id], regions: r.regions || [] }));
  const dr: Drink[] = (drinks as any[]).map(r => ({ id: r.id, name: r.name, p: +r.protein, c: +r.carbs, f: +r.fibre, kid: r.kid_ok, gap: r.gap, ing: r.ingredients || [], enabled: r.enabled, photo: r.photo_url ?? stP[r.starter_id], regions: r.regions || [] }));
  const offIds = [...off, ...[...fr.filter(f => !f.enabled), ...dr.filter(d => !d.enabled)].map(x => x.id)];
  const lib = { dishes: dishMap, fruits: fr, drinks: dr };
  const flags: Record<string, any> = {}; for (const f of flagRows as any[]) if (f.scope === 'platform' && !(f.key in flags)) flags[f.key] = f.value; for (const f of flagRows as any[]) if (f.scope === 'family' && f.family_id === fid) flags[f.key] = f.value;
  const dinerRows = diners as DinerRow[];
  return { settingsRow, diners: dinerRows, lib, prices, paid: (fp.data || []) as any[], off: offIds, mine: mineIds, stateOff: [...off] as string[], dishRows, fruitRows: fr, drinkRows: dr, weeks: Object.fromEntries((weeks as WeekRow[]).map(w => [w.week_start, w])), flags,
    pantry: (pantry as any[]).map(r => ({ ...r, qty: +r.qty, low_at: +r.low_at })), favs: favs as any[], skips: skips as SkipRow[], cooked: (cooked as any[]).map(r => r.day), superAdmin: sa.data === true };
}

/** Family data with live updates from other devices. */
export function useFamily(fid: string | null) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['family', fid], queryFn: () => loadFamily(fid!), enabled: !!fid, select: hydrate });
  useEffect(() => {
    if (!fid) return;
    const ch = supabase.channel('fam:' + fid);
    const inv = () => qc.invalidateQueries({ queryKey: ['family', fid] });
    for (const t of ['family_settings', 'diners', 'dishes', 'dish_state', 'fruits', 'drinks', 'weeks', 'families', 'memberships', 'pantry_items', 'favourites', 'skips', 'cooked_days', 'family_prices'])
      ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `family_id=eq.${fid}` }, inv);
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'week_ticks', filter: `family_id=eq.${fid}` }, (p: any) => {
      const r = p.new?.week_start ? p.new : p.old; if (r?.week_start) qc.invalidateQueries({ queryKey: ['ticks', fid, r.week_start] });
    });
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'shop_extra', filter: `family_id=eq.${fid}` }, () => qc.invalidateQueries({ queryKey: ['shop_extra', fid] }));
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'shop_edits', filter: `family_id=eq.${fid}` }, () => qc.invalidateQueries({ queryKey: ['shop_edits', fid] }));
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'shop_removed', filter: `family_id=eq.${fid}` }, () => qc.invalidateQueries({ queryKey: ['shop_removed', fid] }));
    ch.subscribe();
    return () => { supabase.removeChannel(ch) };
  }, [fid, qc]);
  return q;
}

/** Planner weights: each person's favourites plus the family taste profile (setup answers ranked by the taste model). */
export function favCounts(fd: FamilyData) {
  const c: Record<string, number> = { ...(fd.settingsRow?.taste?.boost || {}) };
  const pr = fd.settingsRow?.profile || {}; const sts: string[] = pr.states?.length ? pr.states : pr.state ? [pr.state] : []; const st = sts.length > 0; const ours: string[] = fd.settingsRow?.profile?.cuisines || [];
  // local food first: dishes from the home state or chosen cuisines, fruits and drinks grown or loved there
  if (st || ours.length) { for (const d of Object.values(fd.lib.dishes)) if (!c[d.id] && (sts.includes(d.region || '') || ours.includes(d.cuisine || ''))) c[d.id] = 1;
    for (const x of [...fd.lib.fruits, ...fd.lib.drinks] as any[]) if (!c[x.id] && st && (x.regions || []).some((r: string) => sts.includes(r))) c[x.id] = 1 }
  for (const f of fd.favs) c[f.dish_id] = (c[f.dish_id] || 0) + 1; return c;
}
const MEAT: [string, RegExp][] = [['mutton', /mutton|lamb|goat|keema|rogan josh|laal maas|nihari|haleem|salli boti|dhansak|galouti|seekh/i], ['pork', /pork|pandi|sorpotel|vindaloo|bacon|ham\b/i], ['beef', /beef/i], ['fish', /fish|prawn|shrimp|crab|ilish|machh|meen|karimeen|surmai|chingri|royyala|tenga/i], ['chicken', /chicken|kozhi|kodi|kombdi|murgh/i], ['duck', /duck/i]];
/** True when a dish breaks the family's food rules from setup. */
export function breaksRules(d: Dish, p: any): boolean {
  if (!p?.diet) return false;
  const txt = d.name + ' ' + d.ing.map(i => i.n).join(' ');
  const egg = d.tags.includes('eg') || /\beggs?\b/i.test(txt);
  const meats = MEAT.filter(([, re]) => re.test(txt)).map(([k]) => k).concat(d.tags.includes('ck') ? ['chicken'] : [], d.tags.includes('fi') ? ['fish'] : []);
  if (p.diet === 'vegan' && dishLevel(d) > 0) return true;
  if (p.diet === 'veg' && (egg || meats.length)) return true;
  if (p.diet === 'egg' && meats.length) return true;
  if (p.diet === 'nonveg' && Array.isArray(p.meats) && p.meats.length && meats.some(m => !p.meats.includes(m === 'duck' ? 'chicken' : m))) return true;
  if (p.noOnionGarlic && d.ing.some(i => /^(onion|garlic|spring onion|shallots?)$/i.test(i.n))) return true;
  return false;
}
/** Portion weight skipped per day and slot in the week starting ws. */
export function weekSkips(fd: FamilyData, ws: string): Skips {
  const w = Object.fromEntries(fd.diners.map(d => [d.id, +d.portion_weight])); const start = dayNum(ws);
  return skipWeights(fd.skips.map(r => ({ day: dayNum(r.day) - start, slot: r.slot, w: w[r.diner_id] || 0 })).filter(r => r.day >= 0 && r.day < 6));
}
export const myDiner = (fd: FamilyData, uid: string) => fd.diners.find(d => d.user_id === uid) || null;
export function planInput(fd: FamilyData, ws: string): PlanInput {
  const budget = +fd.settingsRow?.budget_week || 0;
  return { lib: fd.lib, settings: fd.settings, weekStart: ws, favs: favCounts(fd), prices: fd.prices || {}, budget: budget > 0 ? budget : undefined, history: Object.values(fd.weeks).filter(w => w.status === 'saved').map(w => ({ weekStart: w.week_start, plan: w.plan })) };
}
/** The stored week, or a deterministic draft generated on the device. */
export function useWeek(fd: FamilyData | undefined, ws: string) {
  return useMemo(() => {
    if (!fd) return null;
    const row = fd.weeks[ws];
    if (row) return { ...row, virtual: false };
    return { id: '', family_id: '', week_start: ws, status: 'draft' as const, regen_count: 0, swap_count: 0, plan: generate(planInput(fd, ws), 0), locks: [] as string[], version: 0, updated_by: null, virtual: true };
  }, [fd, ws]);
}

/* ---------- ticks with an offline queue ---------- */
type Op = { kind: 'tick'; fid: string; ws: string; t: 'have' | 'done'; key: string; checked: boolean }
  | { kind: 'week'; fid: string; ws: string; status: string; plan: Plan; locks: string[]; regen: number; swaps: number; expected: number };
const QK = 'familymenu.queue';
let queue: Op[] = (() => { try { return JSON.parse(localStorage.getItem(QK) || '[]') } catch { return [] } })();
let pending = 0; const subs = new Set<() => void>();
const emit = () => { try { localStorage.setItem(QK, JSON.stringify(queue)) } catch { /* storage full */ } subs.forEach(f => f()) };
export function useSyncState() {
  return useSyncExternalStore(f => { subs.add(f); addEventListener('online', f); addEventListener('offline', f); return () => { subs.delete(f); removeEventListener('online', f); removeEventListener('offline', f) } },
    () => !navigator.onLine ? 'Offline' : pending || queue.length ? 'Saving' : 'Saved');
}
async function run(op: Op) {
  if (op.kind === 'tick') { const { error } = await supabase.from('week_ticks').upsert({ family_id: op.fid, week_start: op.ws, kind: op.t, key: op.key, checked: op.checked, updated_at: new Date().toISOString() }); if (error) throw error; return }
  const { data, error } = await supabase.rpc('upsert_week', { p_family: op.fid, p_week: op.ws, p_status: op.status, p_plan: op.plan, p_locks: op.locks, p_regen: op.regen, p_swaps: op.swaps, p_expected: op.expected });
  if (error) throw error; return data;
}
export class ConflictError extends Error { }
export async function send(op: Op): Promise<any> {
  if (!navigator.onLine) { queue.push(op); emit(); return null }
  pending++; emit();
  try { return await run(op) }
  catch (e: any) {
    if (e?.code === 'P0409' || /version_conflict/.test(e?.message || '')) throw new ConflictError('conflict');
    if (/fetch|network/i.test(e?.message || '')) { queue.push(op); return null }
    throw e;
  } finally { pending--; emit() }
}
export async function flush() {
  if (!navigator.onLine || !queue.length) return; const q = queue; queue = []; emit();
  for (const op of q) { try { await run(op) } catch (e: any) { if (/fetch|network/i.test(e?.message || '')) queue.push(op) } }
  emit(); queryClient.invalidateQueries();
}
addEventListener('online', () => { flush() });

export function useTicks(fid: string | null, ws: string) {
  return useQuery({ queryKey: ['ticks', fid, ws], enabled: !!fid, queryFn: async () => {
    const rows = await must(supabase.from('week_ticks').select('kind,key,checked').eq('family_id', fid!).eq('week_start', ws));
    const t = { have: new Set<string>(), done: new Set<string>() }; for (const r of rows as any[]) if (r.checked) t[r.kind as 'have' | 'done'].add(r.key);
    for (const op of queue) if (op.kind === 'tick' && op.fid === fid && op.ws === ws) op.checked ? t[op.t].add(op.key) : t[op.t].delete(op.key);
    return t;
  } });
}
export function setTick(fid: string, ws: string, t: 'have' | 'done', key: string, checked: boolean) {
  queryClient.setQueryData(['ticks', fid, ws], (old: any) => { const n = { have: new Set(old?.have || []), done: new Set(old?.done || []) }; checked ? n[t].add(key) : n[t].delete(key); return n });
  return send({ kind: 'tick', fid, ws, t, key, checked });
}
/** Save a week with the version guard; on conflict the caller reloads. */
export async function writeWeek(fid: string, w: { week_start: string; status: string; plan: Plan; locks: string[]; regen_count: number; swap_count: number; version: number }) {
  queryClient.setQueryData(['family', fid], (old: FamilyRaw | undefined) => old && { ...old, weeks: { ...old.weeks, [w.week_start]: { ...(old.weeks[w.week_start] || {}), ...w, family_id: fid, version: w.version + 1 } as WeekRow } });
  try { await send({ kind: 'week', fid, ws: w.week_start, status: w.status, plan: w.plan, locks: w.locks, regen: w.regen_count, swaps: w.swap_count, expected: w.version }) }
  finally { if (navigator.onLine) queryClient.invalidateQueries({ queryKey: ['family', fid] }) }
}
export const discardDrafts = (fid: string) => supabase.rpc('discard_drafts', { p_family: fid });

/** Starting "My recipes" for a family: their picks and taste, dishes from home, and enough of each kind for a full week. */
export function pickMine(fd: FamilyData): string[] {
  const pr = fd.settingsRow?.profile || {}; const boost: Record<string, number> = fd.settingsRow?.taste?.boost || {};
  const homes: string[] = pr.states?.length ? pr.states : pr.state ? [pr.state] : []; const cuis: string[] = pr.cuisines || [];
  const picked = new Set<string>([...(pr.familyFavs || []), ...(pr.cookUsual || []), ...(pr.cookLikes || []), ...fd.favs.map(f => f.dish_id)]);
  const all = Object.values(fd.lib.dishes).filter(d => !d.custom && fd.fits(d.id));
  const score = (d: Dish) => (picked.has(d.id) ? 10 : 0) + (boost[d.id] || 0) * 3 + (homes.includes(d.region || '') ? 1.5 : 0) + (cuis.includes(d.cuisine || '') ? 1 : 0) + (d.core ? 1 : 0);
  const out = new Set<string>(); const sorted = [...all].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  const profiled = !!(pr.cuisines?.length || Object.keys(boost).length);
  for (const d of sorted) if (picked.has(d.id) || boost[d.id] >= 1 || (!profiled && d.core) || (d.core && ['r', 'br', 'c'].includes(d.type)) || (d.core && (d.tags.includes('basic') || d.tags.includes('sp')))) out.add(d.id);
  const need = (f: (d: Dish) => boolean, n: number) => { let have = [...out].filter(id => f(fd.lib.dishes[id])).length; for (const d of sorted) { if (have >= n) break; if (!out.has(d.id) && f(d)) { out.add(d.id); have++ } } };
  need(d => d.type === 'b', 10); need(d => d.type === 's', 10); need(d => d.type === 's' && d.tags.includes('sp'), 3); need(d => d.type === 'sd', 6); need(d => d.type === 'w', 5);
  need(d => d.type === 'l', 18); need(d => d.type === 'l' && (d.goes === 'R' || d.goes === 'E'), 7); need(d => d.type === 'l' && ['T', 'E', 'S'].includes(d.goes), 7);
  need(d => d.type === 'l' && d.tags.includes('ck'), 3); need(d => d.type === 'l' && d.tags.includes('pn'), 3); need(d => d.type === 'r', 4); need(d => d.type === 'br', 3);
  return [...out];
}
/** Fill My recipes (only adds; dishes the family took out stay out) and switch the family to using it. */
export async function seedMine(fd: FamilyData, fid: string) {
  const skip = new Set(fd.stateOff); const rows = pickMine(fd).map(id => fd.dishRows[id]?.rowId || id).filter(r => !skip.has(r)).map(dish_id => ({ family_id: fid, dish_id, enabled: true }));
  for (let i = 0; i < rows.length; i += 200) { const { error } = await supabase.from('dish_state').upsert(rows.slice(i, i + 200)); if (error) throw error }
  const { error } = await supabase.from('family_settings').update({ curated: true }).eq('family_id', fid); if (error) throw error;
  return rows.length;
}
