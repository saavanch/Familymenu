/* Family Menu planner: pure functions, same code on client and server.
   Input in, plan out. Deterministic for a given week start and regeneration counter. */

export type DishType = 'b' | 'l' | 'w' | 's' | 'sd' | 'r' | 'br' | 'c' | 'so' | 'ds' | 'sa';
export interface Ingredient { n: string; q: number; u: 'g' | 'ml' | 'pc' | 'tsp' | 'tbsp' }
export interface Dish { id: string; name: string; type: DishType; goes: '' | 'R' | 'T' | 'E' | 'S' | 'solo'; p: number; c: number; f: number; tags: string[]; chut: string[]; ing: Ingredient[]; prep: { k: 'S' | 'N'; t: string }[]; steps: string[]; chk?: boolean; custom?: boolean; owner?: string | null; cuisine?: string; region?: string; portionG?: number | null; kcal?: number | null; timeMin?: number | null; serves?: string | null; photo?: string | null; photoStatus?: string; submission?: string; core?: boolean; parts?: string[] }
export interface Fruit { id: string; name: string; p: number; c: number; f: number; q: number; u: 'pc' | 'g'; enabled?: boolean; photo?: string | null; regions?: string[] }
export interface Drink { id: string; name: string; p: number; c: number; f: number; kid: boolean; gap: '' | 'fibre' | 'protein'; ing: Ingredient[]; enabled?: boolean; photo?: string | null; regions?: string[] }
export type Diet = 'vegan' | 'veg' | 'egg' | 'nonveg';
export interface Diner { label: string; age: number; w: number; adult?: boolean; diet?: Diet }
export interface Settings {
  diners: Diner[]; dinnerShare: number; treatCap: number; anchors: { chicken: number[]; paneer: number[]; sprouts: number[] };
  startRice: boolean; targets: { protein: number; carbs: number; fibre: number }; recencyWindowDays: number; historyWeeks: number;
}
export interface Lunch { main?: string; rice?: string; bread?: string; side?: string }
/** alt: a second dish for people whose food rule the slot's dish breaks (e.g. veg members on a chicken day). */
export type Alt = Partial<Record<'drink' | 'bf' | 'lunch' | 'snack', string>>;
export interface Day { drink?: string | null; bf?: string | null; fruit?: string | null; lunch?: Lunch | null; snack?: string | null; alt?: Alt }
export type Plan = Day[];
export type Slot = 'drink' | 'bf' | 'fruit' | 'lunch' | 'snack';
export interface SavedWeek { weekStart: string; plan: Plan }
export interface Library { dishes: Record<string, Dish>; fruits: Fruit[]; drinks: Drink[]; enabled: (id: string) => boolean }
/** Rupees per 1 g, 1 ml or 1 piece, by lower-case ingredient name. */
export type Prices = Record<string, { u: 'g' | 'ml' | 'pc'; per: number }>;
export interface PlanInput { lib: Library; settings: Settings; history: SavedWeek[]; weekStart: string; /** dish id → how many people marked it a favourite */ favs?: Record<string, number>;
  /** what things cost, for budget planning */ prices?: Prices; /** weekly food budget in rupees; the planner stays under it when it can */ budget?: number }
/** Portion weight skipped, keyed `${dayIndex}.${slot}`; slot is a Slot or 'dinner'. */
export type Skips = Record<string, number>;

export const SLOTS: Slot[] = ['drink', 'bf', 'fruit', 'lunch', 'snack'];
export const PROT = ['ck', 'pn', 'eg', 'fi'];
export const DEFAULT_SETTINGS: Settings = {
  diners: [{ label: 'Man, 44', age: 44, w: 1 }, { label: 'Woman, 41', age: 41, w: .85 }, { label: 'Girl, 17', age: 17, w: .85 }, { label: 'Boy, 7', age: 7, w: .6 }],
  dinnerShare: .5, treatCap: 2, anchors: { chicken: [0, 2], paneer: [1, 3], sprouts: [1, 3, 4] }, startRice: true,
  targets: { protein: 55, carbs: 240, fibre: 28 }, recencyWindowDays: 28, historyWeeks: 10
};

/* ---------- dates (local, no time zones) ---------- */
const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) };
export const addDays = (s: string, n: number) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d) };
export const dayNum = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5) };
/** Next Monday on Saturday or Sunday, otherwise this week's Monday. */
export function planningWeek(now = new Date()) { const g = now.getDay(); const d = new Date(now.getFullYear(), now.getMonth(), now.getDate()); d.setDate(d.getDate() + (g === 6 ? 2 : g === 0 ? 1 : 1 - g)); return ymd(d) }

/* ---------- seeded random ---------- */
export function rng(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }

const has = (d: { tags?: string[] } | undefined | null, t: string) => !!d && !!d.tags && d.tags.includes(t);
const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o));
export const riceDay = (d: number, s: Settings) => (d % 2 === 0) === !!s.startRice;
export function dayIds(day: Day | undefined) { const out: string[] = []; if (!day) return out; for (const k of ['drink', 'bf', 'fruit', 'snack'] as const) { const v = day[k]; if (v) out.push(v) } const L = day.lunch || {}; for (const k of ['main', 'rice', 'bread', 'side'] as const) { const v = L[k]; if (v) out.push(v) } return out }
export function altIds(day: Day | undefined) { return Object.values(day?.alt || {}).filter(Boolean) as string[] }

interface Env { lib: Library; L: Record<string, Dish>; st: Settings; start: number; hist: Record<string, number>; r: () => number; win: number; favs: Record<string, number>; inp?: PlanInput; avgCost?: number }
function makeEnv(inp: PlanInput, salt: string): Env {
  const start = dayNum(inp.weekStart), lim = start - inp.settings.historyWeeks * 7, hist: Record<string, number> = {};
  for (const w of inp.history) { const s = dayNum(w.weekStart); if (s >= start || s < lim) continue; w.plan.forEach((day, i) => { for (const id of dayIds(day)) hist[id] = Math.max(hist[id] ?? -1e9, s + i) }) }
  let avgCost = 0; if (inp.budget && inp.prices) { const cs = Object.values(inp.lib.dishes).filter(d => ['l', 'w', 'b', 's'].includes(d.type) && inp.lib.enabled(d.id)).map(d => dishCost(d, inp.lib, inp.prices!).cost).filter(c => c > 0); avgCost = cs.length ? cs.reduce((a, b) => a + b, 0) / cs.length : 0 }
  return { lib: inp.lib, L: inp.lib.dishes, st: inp.settings, start, hist, r: rng(hash(inp.weekStart + '#' + salt)), win: inp.settings.recencyWindowDays || 28, favs: inp.favs || {}, inp, avgCost };
}
function countCtx(P: Plan, skipD: number, skipS: Slot, L: Record<string, Dish>) {
  const c = { used: {} as Record<string, number>, treats: 0, fish: 0, ckBf: 0, solo: 0 };
  P.forEach((day, d) => { for (const s of SLOTS) { if (d === skipD && s === skipS) continue; const v = day[s]; if (!v) continue;
    const ids = s === 'lunch' ? [(v as Lunch).main, (v as Lunch).rice, (v as Lunch).bread, (v as Lunch).side].filter(Boolean) as string[] : [v as string];
    for (const id of ids) { c.used[id] = (c.used[id] || 0) + 1; const x = L[id]; if (!x) continue; if (has(x, 'tr')) c.treats++;
      if (s === 'lunch' && has(x, 'fi')) c.fish++; if (s === 'bf' && has(x, 'ck')) c.ckBf++; if (s === 'lunch' && id === (v as Lunch).main && x.goes === 'solo') c.solo++ } } });
  return c;
}
type Item = { id: string; tags: string[] } & Record<string, any>;
function choose<T extends Item>(items: T[], hard: ((x: T) => boolean)[], soft: ((x: T) => boolean)[], k: number, r: () => number, score: (x: T) => number, wt: (x: T) => number = () => 1): T | null {
  const pool = items.filter(x => hard.every(f => f(x))); if (!pool.length) return null;
  let s = soft.slice(), p: T[] = [];
  while (true) { p = pool.filter(x => s.every(f => f(x))); if (p.length || !s.length) break; s.pop() }
  if (!p.length) p = pool;
  const sc = p.map(x => ({ x, s: score(x) })).sort((a, b) => b.s - a.s || (a.x.id < b.x.id ? -1 : 1)).slice(0, k);
  const w = sc.map(o => Math.max(.03, o.s + .3) ** 2 * wt(o.x)); let t = w.reduce((a, b) => a + b, 0) * r();
  for (let i = 0; i < sc.length; i++) { t -= w[i]; if (t <= 0) return sc[i].x } return sc[sc.length - 1].x;
}
const favBonus = (E: Env, id: string) => Math.min(E.favs[id] || 0, 3) * .15;
const rec = (E: Env, id: string, d: number) => { const x = E.L[id]; if (x && has(x, 'basic')) return 1; const l = E.hist[id]; const base = l == null ? 1 : Math.min(Math.max(E.start + d - l, 0), E.win) / E.win; return base + favBonus(E, id) - costPenalty(E, id) };
// on a budget, dearer dishes come up less often (cheap ones a little more)
const costPenalty = (E: Env, id: string) => { const inp = E.inp; if (!inp?.budget || !inp.prices || !E.L[id]) return 0; const c = dishCost(E.L[id], E.lib, inp.prices).cost; const avg = E.avgCost || 0; return avg ? Math.max(-.15, Math.min(.6, (c / avg - 1) * .35)) : 0 };
const prevWk = (E: Env, id: string) => { const x = E.L[id]; if (x && has(x, 'basic')) return false; const l = E.hist[id]; return l != null && l >= E.start - 7 };
const lunchProt = (L: Record<string, Dish>, v?: Lunch | null) => v ? [v.main, v.side].flatMap(id => id && L[id] ? L[id].tags.filter(t => PROT.includes(t)) : []) : [];

function fill(slot: Slot, d: number, P: Plan, E: Env, exclude: string | null): any {
  const { L, st, r, lib } = E; const ctx = countCtx(P, d, slot, L); const cap = st.treatCap ?? 2;
  const prev = P[d - 1]?.[slot] as any, next = P[d + 1]?.[slot] as any;
  const sc = (x: Item) => rec(E, x.id, d) - (ctx.used[x.id] && !has(x, 'basic') ? 1.2 : 0);
  const notUsed = (x: Item) => !ctx.used[x.id] || has(x, 'basic'); const notPrev = (x: Item) => !prevWk(E, x.id);
  const ex = (x: Item) => x.id !== exclude;
  if (slot === 'drink') { const it = lib.drinks.filter(x => lib.enabled(x.id)).map(x => ({ ...x, tags: [] as string[] }));
    return choose(it, [ex], [x => x.id !== prev && x.id !== next, x => (ctx.used[x.id] || 0) < 2], 6, r, sc)?.id ?? null }
  if (slot === 'fruit') { const it = lib.fruits.filter(x => lib.enabled(x.id)).map(x => ({ ...x, tags: [] as string[] }));
    return choose(it, [ex], [x => x.id !== prev && x.id !== next, notUsed], 6, r, sc)?.id ?? null }
  if (slot === 'bf') { const it = Object.values(L).filter(x => x.type === 'b' && lib.enabled(x.id)); const pb = L[prev], nb = L[next];
    return choose(it, [ex, x => !has(x, 'tr') || ctx.treats < cap, x => !has(x, 'ck') || ctx.ckBf < 1], [notUsed, x => !(has(x, 'bt') && (has(pb, 'bt') || has(nb, 'bt'))), notPrev], 12, r, sc)?.id ?? null }
  if (slot === 'snack') { const it = Object.values(L).filter(x => x.type === 's' && lib.enabled(x.id)); const spDay = (st.anchors.sprouts || []).includes(d);
    const hard = [ex, (x: Dish) => !has(x, 'tr') || ctx.treats < cap, spDay ? (x: Dish) => has(x, 'sp') : (x: Dish) => !has(x, 'sp')];
    let v = choose(it, hard, [notUsed, x => x.id !== prev && x.id !== next, notPrev], 12, r, sc, x => has(x, 'tr') ? (d === 5 ? 2 : .5) : 1);
    if (!v && spDay) v = choose(it, [ex, x => !has(x, 'tr') || ctx.treats < cap], [notUsed, notPrev], 12, r, sc); return v?.id ?? null }
  return fillLunch(d, P, E, ctx, exclude);
}
function fillLunch(d: number, P: Plan, E: Env, ctx: ReturnType<typeof countCtx>, exclude: string | null): Lunch | null {
  const { L, st, r, lib } = E; const cap = st.treatCap ?? 2; const A = st.anchors; const isSat = d === 5; const rd = riceDay(d, st);
  const aCk = (A.chicken || []).includes(d), aPn = !aCk && (A.paneer || []).includes(d);
  const prevL = P[d - 1]?.lunch, nextL = P[d + 1]?.lunch; const adjProt = [...lunchProt(L, prevL), ...lunchProt(L, nextL)];
  const adjPo = [prevL, nextL].some(v => v && v.main && has(L[v.main], 'po'));
  let items: Dish[];
  if (isSat) items = Object.values(L).filter(x => x.type === 'w');
  else if (rd) items = Object.values(L).filter(x => (x.type === 'l' && (x.goes === 'R' || x.goes === 'E')) || (x.type === 'r' && x.goes === 'solo'));
  else items = Object.values(L).filter(x => x.type === 'l' && ['T', 'E', 'S'].includes(x.goes));
  items = items.filter(x => lib.enabled(x.id));
  const prot = (x: Dish) => PROT.some(t => has(x, t));
  const sc = (x: Dish) => rec(E, x.id, d) - (ctx.used[x.id] ? 1.2 : 0);
  const base = [(x: Dish) => x.id !== exclude, (x: Dish) => !has(x, 'tr') || ctx.treats < cap, (x: Dish) => !has(x, 'fi') || ctx.fish < 1, (x: Dish) => x.goes !== 'solo' || ctx.solo < 1];
  const anc = aCk ? (x: Dish) => has(x, 'ck') || (rd && !isSat && !prot(x) && x.type !== 'r') : aPn ? (x: Dish) => has(x, 'pn') : (x: Dish) => !has(x, 'ck') && !has(x, 'pn');
  const soft = [(x: Dish) => !ctx.used[x.id], (x: Dish) => !x.tags.some(t => PROT.includes(t) && adjProt.includes(t)), (x: Dish) => !(has(x, 'po') && adjPo), (x: Dish) => !prevWk(E, x.id)];
  const wt = (x: Dish) => (has(x, 'rh') ? 1.3 : 1) * (aCk && !has(x, 'ck') ? .7 : 1) * (x.goes === 'solo' ? .5 : 1);
  let main = choose(items, [...base, anc], soft, 25, r, sc, wt);
  if (!main) main = choose(items, [...base, x => !has(x, 'ck') && !has(x, 'pn')], soft, 25, r, sc, wt) || choose(items, [], soft, 25, r, sc, wt);
  if (!main) return null;
  const out: Lunch = { main: main.id }; const needCk = aCk && !has(main, 'ck');
  const isS = main.goes === 'S', solo = main.goes === 'solo'; const useRice = isSat ? riceDay(5, st) : rd;
  const ex2 = (x: Dish) => !ctx.used[x.id] || has(x, 'basic');
  if (!isS && !solo) {
    if (useRice) { const style = has(main, 'sd') ? 'sd' : has(main, 'nd') ? 'nd' : '';
      const W: Record<string, number> = style === 'sd' ? { r_steamed: 6, r_ghee: .8, r_jeera: .8 } : style === 'nd' ? { r_pulao: 3, r_jeera: 3, r_steamed: 2, r_corn: 1.5, r_methi: 1.5, r_ghee: .5 } : { r_steamed: 4, r_pulao: 1, r_jeera: 1 };
      const ri = Object.values(L).filter(x => x.type === 'r' && x.goes !== 'solo' && lib.enabled(x.id) && (W[x.id] || x.custom));
      out.rice = choose(ri, [], [ex2], 10, r, x => rec(E, x.id, d) * .5 + .5, x => W[x.id] || 1)?.id || 'r_steamed' }
    else { const br = Object.values(L).filter(x => x.type === 'br' && lib.enabled(x.id) && !['br_pav', 'br_dosa', 'br_kayada'].includes(x.id) && !x.chk);
      const W: Record<string, number> = { br_chap: 6, br_kori: 9, br_aapam: 4, br_poori: 1 };
      out.bread = choose(br, [x => !has(x, 'reg') || (!!x.cuisine && x.cuisine === main.cuisine) || (!!x.region && x.region === main.region), x => x.id !== 'br_poori' || (has(main, 'nd') && ctx.treats < cap), x => x.id !== 'br_aapam' || has(main, 'ap'), x => x.id !== 'br_kori' || has(main, 'ck')], [ex2], 10, r, x => rec(E, x.id, d) * .5 + .5, x => W[x.id] || 1)?.id || 'br_chap' }
  }
  if (solo || needCk || (useRice && !isS && has(main, 'sd'))) {
    const sds = Object.values(L).filter(x => x.type === 'sd' && lib.enabled(x.id));
    const v = choose(sds, [needCk ? x => has(x, 'ck') : x => !has(x, 'ck')], [x => !ctx.used[x.id], x => !prevWk(E, x.id)], 10, r, x => rec(E, x.id, d) - (ctx.used[x.id] ? 1.2 : 0));
    if (v) out.side = v.id }
  return out;
}

/* ---------- nutrition ---------- */
export interface Totals { p: number; c: number; f: number }
function nutr(id: string | null | undefined, lib: Library): Totals { if (!id) return { p: 0, c: 0, f: 0 }; const x: any = lib.dishes[id] || lib.fruits.find(o => o.id === id) || lib.drinks.find(o => o.id === id); return x ? { p: +x.p || 0, c: +x.c || 0, f: +x.f || 0 } : { p: 0, c: 0, f: 0 } }
export function totals(day: Day, lib: Library, s: Settings): Totals {
  const t = { p: 0, c: 0, f: 0 }; const ds = +s.dinnerShare;
  for (const k of ['drink', 'bf', 'fruit', 'snack'] as const) { const n = nutr(day[k], lib); t.p += n.p; t.c += n.c; t.f += n.f }
  const lu = day.lunch || {}; for (const k of ['main', 'rice', 'bread', 'side'] as const) { const n = nutr(lu[k], lib); t.p += n.p * (1 + ds); t.c += n.c * (1 + ds); t.f += n.f * (1 + ds) }
  return t;
}
export function flags(t: Totals, s: Settings) { const T = s.targets, o: string[] = []; if (t.p < .85 * T.protein) o.push('Low protein'); if (t.f < .8 * T.fibre) o.push('Low fibre'); if (t.c > 1.25 * T.carbs) o.push('Carb-heavy'); return o }
function bad(t: Totals, s: Settings) { const T = s.targets; return 3 * (Math.max(0, .85 * T.protein - t.p) / T.protein + Math.max(0, .8 * T.fibre - t.f) / T.fibre + Math.max(0, t.c - 1.25 * T.carbs) / T.carbs) + .3 * (Math.max(0, T.protein - t.p) / T.protein + Math.max(0, T.fibre - t.f) / T.fibre) }
function nudge(P: Plan, locks: string[], E: Env) {
  const { L, st, lib } = E;
  for (let d = 0; d < 6; d++) { const t0 = totals(P[d], lib, st); if (!flags(t0, st).length) continue; let best: [Slot, string] | null = null, bb = bad(t0, st);
    for (const slot of ['fruit', 'drink', 'snack'] as Slot[]) { if (locks.includes(d + '.' + slot)) continue; if (slot === 'snack' && (st.anchors.sprouts || []).includes(d)) continue;
      const ctx = countCtx(P, d, slot, L); const prev = P[d - 1]?.[slot], next = P[d + 1]?.[slot];
      const list: Item[] = slot === 'fruit' ? lib.fruits as any : slot === 'drink' ? lib.drinks as any : Object.values(L).filter(x => x.type === 's' && !has(x, 'sp'));
      for (const x of list) { if (!lib.enabled(x.id) || x.id === P[d][slot] || x.id === prev || x.id === next) continue;
        if (slot !== 'drink' && ctx.used[x.id]) continue; if (slot === 'drink' && (ctx.used[x.id] || 0) >= 2) continue;
        if (slot === 'snack' && ((has(x, 'tr') && ctx.treats >= (st.treatCap ?? 2)) || prevWk(E, x.id))) continue;
        const b = bad(totals({ ...P[d], [slot]: x.id }, lib, st), st); if (b < bb - .04) { bb = b; best = [slot, x.id] } } }
    if (best) (P[d] as any)[best[0]] = best[1] }
}

/* ---------- mixed food rules ---------- */
export const DIET_RANK: Record<Diet, number> = { vegan: 0, veg: 1, egg: 2, nonveg: 3 };
export const DIET_NAME: Record<Diet, string> = { vegan: 'vegan', veg: 'veg', egg: 'eggetarian', nonveg: 'non-veg' };
const MEAT_RE = /chicken|mutton|lamb|goat|keema|pork|beef|bacon|\bham\b|fish|prawn|shrimp|crab|squid|ilish|machh|meen|karimeen|surmai|chingri|royyala|kozhi|kodi|kombdi|murgh|duck|rogan josh|laal maas|nihari|haleem|salli boti|galouti|seekh|sorpotel|vindaloo/i;
const DAIRY_RE = /\b(milk|curd|yogurt|yoghurt|dahi|paneer|ghee|butter|buttermilk|cream|cheese|khoa|khoya|mawa|condensed milk|malai|honey|lassi|chhena|rabri)\b/i;
/** The least strict diet that can eat this: 0 vegan, 1 veg, 2 eggetarian, 3 non-veg. */
export function dishLevel(x: { name: string; tags?: string[]; ing?: Ingredient[] } | null | undefined): number {
  if (!x) return 0; const tags = x.tags || []; const txt = x.name + ' ' + (x.ing || []).map(i => i.n).join(' ');
  if (tags.includes('ck') || tags.includes('fi') || MEAT_RE.test(txt)) return 3;
  if (tags.includes('eg') || /\beggs?\b|omelette|anda\b|mutta/i.test(txt)) return 2;
  if (DAIRY_RE.test(txt)) return 1; return 0;
}
const dinerRank = (p: Diner) => DIET_RANK[p.diet || 'nonveg'];
/** Who can't eat a dish (by diner index). */
export function cantEat(level: number, s: Settings) { return s.diners.map((p, i) => [p, i] as const).filter(([p]) => dinerRank(p) < level).map(([, i]) => i) }
/** The day's dish (or lunch main) in a slot, and its alt. */
const slotDish = (day: Day, k: keyof Alt) => k === 'lunch' ? day.lunch?.main : day[k];
const itemOf = (lib: Library, id?: string | null): any => id ? lib.dishes[id] || lib.drinks.find(o => o.id === id) || null : null;
/** Share of a slot's portions that eat the main dish (the rest eat the alt). */
export function mainShare(day: Day, k: keyof Alt, lib: Library, s: Settings) {
  if (!day.alt?.[k]) return 1; const P = portions(s) || 1; const out = cantEat(dishLevel(itemOf(lib, slotDish(day, k))), s);
  return Math.max(0, 1 - out.reduce((a, i) => a + (+s.diners[i].w || 0), 0) / P);
}
function addAlts(P: Plan, E: Env, only?: [number, Slot]) {
  const { L, lib, st, r } = E; if (!st.diners.some(p => p.diet && p.diet !== 'nonveg')) { for (const day of P) delete day.alt; return }
  const used = new Set<string>(); P.forEach(day => { for (const id of dayIds(day)) used.add(id); for (const v of Object.values(day.alt || {})) if (v) used.add(v) });
  P.forEach((day, d) => {
    if (only && only[0] !== d) return; const keep: Alt = { ...(day.alt || {}) };
    for (const k of ['drink', 'bf', 'lunch', 'snack'] as (keyof Alt)[]) {
      if (only && only[1] !== k && keep[k]) continue;
      const cur = slotDish(day, k); const lvl = dishLevel(itemOf(lib, cur)); const out = cantEat(lvl, st);
      if (!cur || !out.length) { delete keep[k]; continue }
      const max = Math.min(...out.map(i => dinerRank(st.diners[i])));
      if (keep[k] && dishLevel(itemOf(lib, keep[k])) <= max) continue;
      let items: Item[];
      if (k === 'drink') items = lib.drinks.filter(x => lib.enabled(x.id)).map(x => ({ ...x, tags: [] as string[] }));
      else if (k === 'lunch') { const m = L[cur]; const ok = d === 5 ? ['w', 'l'] : ['l'];
        items = Object.values(L).filter(x => ok.includes(x.type) && lib.enabled(x.id) && (m?.goes === 'solo' ? true : x.goes !== 'solo')) }
      else items = Object.values(L).filter(x => x.type === (k === 'bf' ? 'b' : 's') && lib.enabled(x.id));
      const v = choose(items, [x => x.id !== cur, x => dishLevel(x as any) <= max], [x => !used.has(x.id), x => !prevWk(E, x.id)], 10, r, x => rec(E, x.id, d) + (PROT.some(t => (x.tags || []).includes(t)) ? .2 : 0));
      if (v) { keep[k] = v.id; used.add(v.id) } else delete keep[k] }
    if (Object.keys(keep).length) day.alt = keep; else delete day.alt });
}

/* ---------- cost and budget ---------- */
const G_TSP = 2.5;
/** Price of one ingredient line (amount × unit price), or null when the price is unknown. */
export function lineCost(n: string, q: number, u: string, prices: Prices): number | null {
  const p = prices[n.toLowerCase().trim()]; if (!p) return null;
  let qq = q, uu = u; if (uu === 'tbsp') { qq *= 3; uu = 'tsp' } if (uu === 'tsp') { qq *= p.u === 'ml' ? 5 : G_TSP; uu = p.u === 'ml' ? 'ml' : 'g' }
  if (uu === p.u) return qq * p.per; const g = pieceG(n); if (g && uu === 'pc' && p.u === 'g') return qq * g * p.per; if (g && uu === 'g' && p.u === 'pc') return qq / g * p.per;
  if ((uu === 'g' && p.u === 'ml') || (uu === 'ml' && p.u === 'g')) return qq * p.per; return null;
}
/** Cost of one adult portion of a dish (meals with parts add up their parts); `known` is the share of ingredients with a price. */
export function dishCost(x: Dish, lib: Library, prices: Prices): { cost: number; known: number } {
  if (x.parts?.length && x.parts.every(p => lib.dishes[p])) { const r = x.parts.map(p => dishCost(lib.dishes[p], lib, prices)); return { cost: r.reduce((a, b) => a + b.cost, 0), known: r.reduce((a, b) => a + b.known, 0) / r.length } }
  let cost = 0, n = 0, k = 0; for (const i of x.ing) { if (/^water$|^salt$/i.test(i.n)) continue; n++; const c = lineCost(i.n, i.q, i.u, prices); if (c != null) { cost += c; k++ } }
  return { cost, known: n ? k / n : 1 };
}
/** What the week's shopping would cost before anything in the pantry, and how much of it is priced. */
export function weekCost(plan: Plan, lib: Library, s: Settings, prices: Prices, skips: Skips = {}): { cost: number; known: number; byDay: number[] } {
  const items = shopping(plan, lib, s, skips); let cost = 0, k = 0; for (const i of items) { const c = lineCost(i.n, i.q, i.u, prices); if (c != null) { cost += c; k++ } }
  const byDay = plan.map((_, d) => shopping(plan.map((x, j) => j === d ? x : {} as Day), lib, s, skips).reduce((a, i) => a + (lineCost(i.n, i.q, i.u, prices) || 0), 0));
  return { cost, known: items.length ? k / items.length : 1, byDay };
}
/** Over budget: swap the dearest unlocked meals for cheaper ones from the same kind until the week fits (or nothing cheaper is left). */
function fitBudget(P: Plan, lockList: string[], E: Env) { const locks = new Set(lockList);
  const inp = E.inp; if (!inp?.budget || !inp.prices) return; const prices = inp.prices; const { L, lib, st, r } = E;
  const cost = (id?: string | null) => id && L[id] ? dishCost(L[id], lib, prices).cost : 0;
  for (let round = 0; round < 14; round++) {
    if (weekCost(P, lib, st, prices).cost <= inp.budget) return;
    const cands: { d: number; s: Slot; c: number }[] = [];
    P.forEach((day, d) => { for (const s of ['lunch', 'bf', 'snack'] as Slot[]) { if (locks.has(d + '.' + s)) continue; cands.push({ d, s, c: cost(s === 'lunch' ? day.lunch?.main : day[s] as string) }) } });
    cands.sort((a, b) => b.c - a.c); let done = false;
    for (const { d, s, c } of cands.slice(0, 6)) { const ctx = countCtx(P, d, s, L); const day = P[d];
      if (s === 'lunch') { const m = L[day.lunch?.main || '']; if (!m) continue;
        const v = choose(Object.values(L).filter(x => x.type === m.type && x.goes === m.goes && lib.enabled(x.id) && cost(x.id) < c * .8), [x => !ctx.used[x.id]], [x => !prevWk(E, x.id)], 10, r, x => rec(E, x.id, d));
        if (v) { P[d].lunch = { ...day.lunch, main: v.id }; done = true; break } }
      else { const v = choose(Object.values(L).filter(x => x.type === (s === 'bf' ? 'b' : 's') && lib.enabled(x.id) && cost(x.id) < c * .8 && (s !== 'snack' || !(st.anchors.sprouts || []).includes(d) || has(x, 'sp'))), [x => !ctx.used[x.id]], [], 10, r, x => rec(E, x.id, d));
        if (v) { (P[d] as any)[s] = v.id; done = true; break } } }
    if (!done) return;
  }
}

/* ---------- how healthy ---------- */
export interface HealthWhy { up: boolean; t: string; d: string }
export interface Health { score: number; level: 1 | 2 | 3 | 4 | 5; label: string; notes: string[]; why?: HealthWhy[] }
export const HEALTH_LABELS = ['', 'Have rarely', 'Have sometimes', 'Fine', 'Good', 'Great'] as const;
const toLevel = (sc: number): Health['level'] => sc >= 80 ? 5 : sc >= 65 ? 4 : sc >= 50 ? 3 : sc >= 35 ? 2 : 1;
const mk = (score: number, notes: string[]): Health => { const sc = Math.round(Math.max(0, Math.min(100, score))); const level = toLevel(sc); return { score: sc, level, label: HEALTH_LABELS[level], notes } };
const FRY_RE = /deep[- ]?fr|fried|pakod|pakor|bhaji\b|bajji|vada\b|vade\b|puri\b|poori|bhature|samosa|kachori|chips|65\b|lollipop|koliwada|fritter|pazham pori|punugulu|goli baje|unniyappam/i;
const VEG_ING = /onion|tomato|carrot|beans|cabbage|cauliflower|spinach|palak|methi|greens|leaves|capsicum|peas|brinjal|okra|bhindi|gourd|pumpkin|beetroot|drumstick|cucumber|mushroom|radish|potato|sweet potato|plantain|raw banana|corn|lettuce|broccoli|zucchini|mustard greens|sarson|bamboo|jackfruit|yam|colocasia|arbi|tindora|ivy gourd|chow chow|moringa/i;
const LEAFY = /spinach|palak|methi|greens|sarson|moringa leaves|amaranth|dill|chakota|cheera/i;
const PULSE = /dal\b|lentil|chana|chickpea|rajma|kidney bean|moong|green gram|urad|toor|masoor|cowpea|lobia|sprout|soya|horse gram|kulith|peanut/i;
const FAT = /^(ghee|butter|cream|fresh cream|malai|oil|coconut oil|mustard oil|sunflower oil|groundnut oil|vanaspati)$/i;
const REFINED = /maida|all[- ]purpose flour|white sugar|^sugar$|condensed milk|corn ?flour|refined flour|white bread|^bread$|pav\b|bun\b/i;
/** How healthy one portion of a dish is, on a 5-step scale with plain reasons. Estimates, not medical advice. */
const WHOLE = /ragi|finger millet|millet|jowar|bajra|foxtail|little millet|kodo|barnyard|oats|brown rice|red rice|matta|whole wheat|atta|daliya|broken wheat|quinoa|buckwheat|kuttu|rajgira/i;
const WHITE = /^(rice|raw rice|basmati rice|white rice|sona masoori rice|idli rice|cooked rice|semolina|rava|sooji|vermicelli|rice flour|poha|beaten rice)$/i;
/** How healthy one adult portion is, with plain reasons (what pushed it up or down, and why that matters). */
export function dishHealth(x: Dish, lib?: Library): Health {
  if (lib && x.parts?.length && x.parts.every(p => lib.dishes[p])) {
    const hs = x.parts.map(p => dishHealth(lib.dishes[p])); const why: HealthWhy[] = [];
    for (const h of hs) for (const w of h.why || []) if (!why.some(o => o.t === w.t)) why.push(w);
    return { ...mk(hs.reduce((a, b) => a + b.score, 0) / hs.length, [...new Set(hs.flatMap(h => h.notes))].slice(0, 3)), why: why.slice(0, 6) };
  }
  let sc = 60; const why: HealthWhy[] = []; const up = (n: number, t: string, d: string) => { sc += n; why.push({ up: true, t, d }) }; const down = (n: number, t: string, d: string) => { sc -= n; why.push({ up: false, t, d }) };
  const t = x.name + ' ' + x.steps.join(' ');
  const g = (re: RegExp) => x.ing.filter(i => re.test(i.n)).reduce((a, i) => a + (i.u === 'g' || i.u === 'ml' ? i.q : i.u === 'pc' ? i.q * (pieceG(i.n) || 50) : i.u === 'tbsp' ? i.q * 12 : i.u === 'tsp' ? i.q * 4 : 0), 0);
  const whole = g(WHOLE), white = g(WHITE); const grain = whole + white; const wholeName = x.ing.find(i => WHOLE.test(i.n))?.n.replace(/ flour$/, '') || '';
  if (x.p >= 20) up(12, 'High protein', 'Keeps you full longer and helps build muscle'); else if (x.p >= 12) up(6, 'Good protein', 'Helps you stay full and supports muscles');
  if (x.f >= 8) up(12, 'Lots of fibre', 'Good for digestion and steadier blood sugar'); else if (x.f >= 5) up(6, 'Some fibre', 'Helps digestion');
  if (whole >= 30 && whole >= white) up(10, 'Whole grain' + (wholeName ? ': ' + wholeName : ''), /ragi|finger millet/i.test(wholeName) ? 'Rich in calcium and iron; releases energy slowly' : /millet|jowar|bajra/i.test(wholeName) ? 'Millets release energy slowly and carry minerals' : 'More fibre and minerals than polished grain');
  const veg = g(VEG_ING); if (veg >= 120) up(10, 'Plenty of vegetables', 'Vitamins, minerals and fibre'); else if (veg >= 60) up(4, 'Some vegetables', 'Adds vitamins and fibre');
  if (g(LEAFY) >= 40) up(5, 'Leafy greens', 'Iron, folate and vitamin K');
  if (g(PULSE) >= 15) up(g(PULSE) >= 30 ? 5 : 3, 'Pulses', 'Plant protein and fibre');
  if (/ferment/i.test(t)) up(4, 'Fermented', 'Easier to digest; good for the gut');
  if (x.tags.includes('ca') && !why.some(w => /calcium/i.test(w.d))) up(3, 'Calcium', 'Good for bones and teeth');
  if (x.tags.includes('ir') && !why.some(w => /iron/i.test(w.d))) up(3, 'Iron', 'Helps prevent tiredness and anaemia');
  // a lot of carbs counts against a dish only when they come mostly from polished grain
  if (x.c > 75 && !(whole >= 30 && whole >= white)) down(10, 'Carb-heavy', 'Mostly polished grain: pair it with protein or vegetables');
  else if (x.c > 95) down(4, 'Large portion of carbs', 'Fine for active days; keep the portion in check');
  if ((x.kcal || 0) > 650) down(8, 'Heavy meal', 'Over 650 kcal a portion');
  if (FRY_RE.test(t)) down(15, 'Deep-fried', 'Absorbs a lot of oil');
  if (g(FAT) > 25) down(8, 'Rich in fat', 'Ghee, butter, cream or oil above 25 g a portion');
  if (g(REFINED) > 20) down(10, 'Refined flour or sugar', 'Little fibre; raises blood sugar quickly');
  if (x.tags.includes('tr') && !why.some(w => w.t === 'Deep-fried')) down(10, 'Treat', 'Best kept for now and then');
  void grain;
  const order = [...why.filter(w => !w.up), ...why.filter(w => w.up)];
  return { ...mk(sc, order.map(w => w.t).slice(0, 3)), why: why.sort((a, b) => +b.up - +a.up) };
}
const ING_HEALTH: [RegExp, number, string][] = [[/sugar|jaggery|honey|syrup|condensed/, 25, 'Added sugar'], [/maida|all[- ]purpose|refined flour|corn ?flour/, 28, 'Refined flour'],
  [/ghee|butter|cream|malai|vanaspati|cheese/, 38, 'Rich in fat: use a little'], [/oil$/, 42, 'Use a little'], [/ketchup|sauce|noodles|biscuit|chips|mayonnaise|instant/, 25, 'Processed'],
  [/spinach|palak|methi|greens|leaves|moringa|sarson|amaranth/, 95, 'Leafy greens'], [/dal|lentil|chana|chickpea|rajma|moong|gram|urad|toor|masoor|sprout|soya|beans/, 88, 'Pulses: protein and fibre'],
  [/ragi|millet|jowar|bajra|oats|brown rice|whole wheat|atta|quinoa|daliya/, 82, 'Whole grain'], [/rice|semolina|rava|poha|sooji|vermicelli/, 60, 'Everyday grain'],
  [/egg|chicken|fish|prawn|mutton/, 72, 'Protein'], [/paneer|curd|yogurt|milk|buttermilk/, 68, 'Dairy'], [/nut|almond|cashew|seed|peanut/, 78, 'Good fats'],
  [/salt/, 40, 'Use less'], [/powder|masala|seeds$|turmeric|cumin|pepper|cardamom|clove|cinnamon|chilli/, 85, 'Spice'], [/./, 88, 'Fresh produce']];
/** How healthy an ingredient is in general (loose produce or a product without a Nutri-Score). */
export function ingredientHealth(name: string): Health { const n = name.toLowerCase(); for (const [re, sc, note] of ING_HEALTH) if (re.test(n)) return mk(sc, [note]); return mk(70, []) }
/** Health for a packaged product from its Nutri-Score (A–E) and NOVA group (4 = ultra-processed). */
export function productHealth(nutriscore?: string | null, nova?: number | null, fallback?: string): Health {
  if (!nutriscore && !nova) return fallback ? ingredientHealth(fallback) : mk(60, []);
  const base = nutriscore ? ({ a: 90, b: 75, c: 55, d: 38, e: 22 } as Record<string, number>)[nutriscore] ?? 60 : 60; const notes: string[] = [];
  if (nutriscore) notes.push('Nutri-Score ' + nutriscore.toUpperCase()); if (nova === 4) notes.push('Ultra-processed'); else if (nova === 1) notes.push('Unprocessed');
  return mk(base - (nova === 4 ? 12 : nova === 1 ? -5 : 0), notes);
}

/* ---------- one-tap fixes for a day that is off target ---------- */
export interface Fix { slot: Slot; id: string; from: string | null; dp: number; dc: number; df: number; gain: number }
/** Swaps from the family's own recipes that bring a day closer to its targets, best first. */
export function suggestFixes(inp: PlanInput, plan: Plan, d: number, max = 4): Fix[] {
  const E = makeEnv(inp, 'fix' + d); const { L, lib, st } = E; const day = plan[d]; if (!day) return [];
  const t0 = totals(day, lib, st); const b0 = bad(t0, st); if (!flags(t0, st).length) return [];
  const out: Fix[] = []; const cap = st.treatCap ?? 2;
  for (const slot of ['lunch', 'bf', 'snack', 'fruit', 'drink'] as Slot[]) {
    const ctx = countCtx(plan, d, slot, L); const cur: any = slot === 'lunch' ? day.lunch?.main : day[slot]; if (!cur) continue;
    let list: Item[];
    if (slot === 'fruit') list = lib.fruits.filter(x => lib.enabled(x.id)) as any;
    else if (slot === 'drink') list = lib.drinks.filter(x => lib.enabled(x.id)) as any;
    else if (slot === 'lunch') { const m = L[cur]; list = Object.values(L).filter(x => x.type === m?.type && lib.enabled(x.id) && (x.goes === m.goes || (['R', 'T', 'E'].includes(m.goes) && x.goes === 'E') || (m.goes === 'E' && ['R', 'T'].includes(x.goes) && (x.goes === 'R' ? !!day.lunch?.rice : !!day.lunch?.bread)))) }
    else { const spDay = slot === 'snack' && (st.anchors.sprouts || []).includes(d); list = Object.values(L).filter(x => x.type === (slot === 'bf' ? 'b' : 's') && lib.enabled(x.id) && (!spDay || has(x, 'sp'))) }
    const res: Fix[] = [];
    for (const x of list) { if (x.id === cur) continue; if (slot !== 'drink' && ctx.used[x.id] && !has(x as any, 'basic')) continue; if ((x.tags || []).includes('tr') && ctx.treats >= cap) continue;
      const nd: Day = slot === 'lunch' ? { ...day, lunch: { ...day.lunch, main: x.id } } : { ...day, [slot]: x.id };
      const t = totals(nd, lib, st); const b = bad(t, st); if (b > b0 - .02) continue;
      res.push({ slot, id: x.id, from: cur, dp: t.p - t0.p, dc: t.c - t0.c, df: t.f - t0.f, gain: b0 - b }) }
    out.push(...res.sort((a, b) => b.gain - a.gain).slice(0, 2)) }
  return out.sort((a, b) => b.gain - a.gain).slice(0, max);
}
/** Put a chosen dish into one slot (keeps the rest of the day), and refresh second dishes for mixed food rules. */
export function applyPick(inp: PlanInput, plan: Plan, d: number, slot: Slot, id: string): Plan {
  const E = makeEnv(inp, 'pick' + d + slot + id); const P = clone(plan);
  if (slot === 'lunch') P[d].lunch = { ...(P[d].lunch || {}), main: id }; else (P[d] as any)[slot] = id;
  if (P[d].alt && slot in P[d].alt!) delete (P[d].alt as any)[slot]; addAlts(P, E, [d, slot]); return P;
}

/** Build a week. Locked slots are copied from prevPlan. */
export function generate(inp: PlanInput, regen = 0, locks: string[] = [], prevPlan: Plan | null = null): Plan {
  const E = makeEnv(inp, String(regen)); const P: Plan = Array.from({ length: 6 }, () => ({}));
  for (const k of locks) { const [d, s] = k.split('.'); const v = prevPlan?.[+d]?.[s as Slot]; if (v) (P[+d] as any)[s] = clone(v) }
  for (let d = 0; d < 6; d++) for (const s of ['lunch', 'snack', 'bf', 'drink', 'fruit'] as Slot[]) { if (P[d][s]) continue; (P[d] as any)[s] = fill(s, d, P, E, null) }
  nudge(P, locks, E); fitBudget(P, locks, E); addAlts(P, E); return P;
}
/** Replace one slot with a different valid choice. Returns null if nothing else fits. */
export function swapSlot(inp: PlanInput, plan: Plan, d: number, slot: Slot, nonce: string): Plan | null {
  const E = makeEnv(inp, `s${d}.${slot}.${nonce}`); const P = clone(plan); const cur: any = P[d][slot];
  const exclude = slot === 'lunch' ? cur?.main : cur; (P[d] as any)[slot] = null; const v = fill(slot, d, P, E, exclude);
  if (v == null || (slot === 'lunch' ? v.main === cur?.main : v === cur)) return null; (P[d] as any)[slot] = v; if (P[d].alt && slot in P[d].alt!) delete (P[d].alt as any)[slot]; addAlts(P, E, [d, slot]); return P;
}

/* ---------- shopping & prep ---------- */
export const PANTRY = ['salt', 'oil', 'turmeric', 'chilli powder', 'cooking oil'];
export const CATEGORIES = [['veg', 'Vegetables and greens'], ['fruit', 'Fruit'], ['meat', 'Meat and fish'], ['dairy', 'Dairy and eggs'], ['dal', 'Dals and pulses'], ['grain', 'Grains, flours and bakery'], ['nuts', 'Coconut, nuts and seeds'], ['spice', 'Spices, sauces and pantry']] as const;
const CATW: Record<string, string> = {
  veg: 'onion,tomato,potato,capsicum,carrot,green peas,beans,french beans,okra,cauliflower,ginger,garlic,green chilli,coriander leaves,curry leaves,mint leaves,methi leaves,moringa leaves,spring onion,lettuce,lemon,colocasia,bottle gourd,raw mango,drumstick,mixed vegetables,raw banana,beetroot,chow chow,raw jackfruit,ivy gourd,raw papaya,jackfruit,tapioca,sweet corn,spinach,cabbage,cucumber,mushroom',
  fruit: 'ripe banana,tender coconut,apple,orange,guava,papaya,pomegranate,sapota,watermelon,banana,mango,grapes', meat: 'chicken,fish,mutton,prawn', dairy: 'eggs,milk,curd,paneer,cheese,butter,ghee,cream,mayonnaise',
  dal: 'urad dal,whole urad dal,moong dal,toor dal,chana dal,kala chana,kabuli chana,rajma,green gram,besan,soya chunks',
  grain: 'rice,rice flour,wheat flour,rava,poha,vermicelli,broken wheat,oats,sliced bread,pav,burger buns,pizza base,maida,corn flour,bread crumbs,instant noodles,puffed rice,corn flakes,kori roti wafers,pani puri shells,papdi,popcorn kernels,beaten rice,idli rice,basmati rice,raw rice',
  nuts: 'coconut,peanuts,cashews,chia seeds,makhana,almonds' };
const CATM = Object.entries(CATW).flatMap(([k, v]) => v.split(',').map(p => [p, k] as [string, string])).sort((a, b) => b[0].length - a[0].length);
export function category(n: string) { n = n.toLowerCase().trim(); for (const [p, k] of CATM) if (n === p || n === p + 's') return k; for (const [p, k] of CATM) if (n.endsWith(' ' + p) || n.startsWith(p + ' ')) return k; return 'spice' }
export interface ShopItem { key: string; n: string; u: string; q: number; cat: string; from: string[] }
export const portions = (s: Settings) => s.diners.reduce((a, d) => a + (+d.w || 0), 0);
export const childWeight = (s: Settings) => s.diners.filter(d => +d.age < 12).reduce((a, d) => a + (+d.w || 0), 0);
export function shopping(plan: Plan, lib: Library, s: Settings, skips: Skips = {}, offset = 0): ShopItem[] {
  const P0 = portions(s), ds = +s.dinnerShare, at = (d: number, k: string) => Math.max(0, P0 - (skips[(d + offset) + '.' + k] || 0)); let P = P0; const m: Record<string, { n: string; u: string; q: number; cat: string; from: Set<string> }> = {};
  const add = (i: Ingredient, k: number, from: string | null) => { if (PANTRY.includes(i.n.toLowerCase())) return; let u: string = i.u, q = i.q * k; if (u === 'tbsp') { u = 'tsp'; q *= 3 }
    // "green chilli, slit" is bought as green chilli
    const nm = i.n.split(',')[0].trim(); const key = nm.toLowerCase() + '|' + u;
    (m[key] ??= { n: nm, u, q: 0, cat: category(i.n), from: new Set() }).q += q; if (from) m[key].from.add(from) };
  const addDish = (id: string | null | undefined, k: number): void => { const x = id ? lib.dishes[id] : null; if (!x) return; if (x.parts?.length && x.parts.every(p => lib.dishes[p])) { x.parts.forEach(p => addDish(p, k)); return } x.ing.forEach(i => add(i, k, x.name)); for (const c of x.chut || []) { const y = lib.dishes[c]; y?.ing.forEach(i => add(i, P * .5, y.name)) } };
  plan.forEach((day, d) => { if (!day) return; const sh = (k: keyof Alt) => mainShare(day, k, lib, s); const alt = day.alt || {};
    P = at(d, 'bf'); addDish(day.bf, P * sh('bf')); addDish(alt.bf, P * (1 - sh('bf'))); P = at(d, 'snack'); addDish(day.snack, P * sh('snack')); addDish(alt.snack, P * (1 - sh('snack'))); const lu = day.lunch || {};
    P = at(d, 'lunch'); const lk = at(d, 'lunch') + ds * at(d, 'dinner'); for (const k of ['rice', 'bread', 'side'] as const) addDish(lu[k], lk);
    addDish(lu.main, lk * sh('lunch')); addDish(alt.lunch, lk * (1 - sh('lunch')));
    P = at(d, 'fruit'); const f = lib.fruits.find(o => o.id === day.fruit); if (f) add({ n: f.name, q: f.q, u: f.u }, P, null);
    P = at(d, 'drink'); const dr = lib.drinks.find(o => o.id === day.drink); if (dr) dr.ing.forEach(i => add(i, (dr.kid ? P : Math.max(0, P - childWeight(s))) * sh('drink'), dr.name));
    const da = lib.drinks.find(o => o.id === alt.drink); if (da) da.ing.forEach(i => add(i, P * (1 - sh('drink')), da.name)) });
  // one row per ingredient: the same thing counted in pieces by one recipe and weighed by another is merged into grams
  for (const [key, x] of Object.entries(m)) { if (x.u !== 'pc') continue; const g = pieceG(x.n); const gk = x.n.toLowerCase() + '|g'; if (!g || !m[gk]) continue;
    m[gk].q += x.q * g; for (const f of x.from) m[gk].from.add(f); delete m[key] }
  // teaspoons of something also weighed in grams elsewhere → one line in grams
  for (const [key, x] of Object.entries(m)) { if (x.u !== 'tsp') continue; const mk = x.n.toLowerCase() + '|ml'; if (m[mk]) { m[mk].q += x.q * 5; for (const f of x.from) m[mk].from.add(f); delete m[key]; continue } const gk = x.n.toLowerCase() + '|g'; if (!m[gk]) continue; m[gk].q += x.q * 2.5; for (const f of x.from) m[gk].from.add(f); delete m[key] }
  // millilitres of something also weighed elsewhere (lemon) → grams
  for (const [key, x] of Object.entries(m)) { if (x.u !== 'ml') continue; const gk = x.n.toLowerCase() + '|g'; if (!m[gk]) continue; m[gk].q += x.q; for (const f of x.from) m[gk].from.add(f); delete m[key] }
  // "tomatoes" and "tomato" are the same thing
  for (const [key, x] of Object.entries(m)) { const [n, u] = key.split('|'); const sing = n.endsWith('es') && m[n.slice(0, -2) + '|' + u] ? n.slice(0, -2) : n.endsWith('s') && n.length > 4 && m[n.slice(0, -1) + '|' + u] ? n.slice(0, -1) : null;
    if (!sing) continue; const k2 = sing + '|' + u; m[k2].q += x.q; for (const f of x.from) m[k2].from.add(f); delete m[key] }
  return Object.entries(m).filter(([, x]) => x.q > 0).map(([key, x]) => ({ key, n: x.n, u: x.u, q: x.q, cat: x.cat, from: [...x.from] }));
}
/** Ingredients one day of the plan uses (for taking stock out of the pantry when it is cooked). */
export function dayNeeds(plan: Plan, d: number, lib: Library, s: Settings, skips: Skips = {}): ShopItem[] { return shopping([plan[d]], lib, s, skips, d) }
export interface PantryItem { name: string; unit: string; qty: number }
const unitKey = (u: string) => (u === 'tbsp' ? 'tsp' : u);
/** Take what the pantry already holds off the shopping list. `stock` is how much came from the pantry. */
export function applyPantry(items: ShopItem[], pantry: PantryItem[]): (ShopItem & { stock: number; need: number })[] {
  const nn = (x: string) => { x = x.toLowerCase().trim(); return x.endsWith('oes') ? x.slice(0, -2) : x.endsWith('ies') ? x.slice(0, -3) + 'y' : x.length > 4 && x.endsWith('s') && !x.endsWith('ss') ? x.slice(0, -1) : x };
  const left: Record<string, number> = {}; for (const p of pantry) { const k = nn(p.name) + '|' + unitKey(p.unit); left[k] = (left[k] || 0) + (+p.qty || 0) * (p.unit === 'tbsp' ? 3 : 1) }
  return items.map(i => { const n = nn(i.n); const k = n + '|' + i.u; let stock = Math.min(i.q, left[k] || 0); if (stock) left[k] -= stock;
    // stock kept in another unit (3 bananas cover 360 g of banana; grams of a spice cover teaspoons)
    const pg = pieceG(n); const others: [string, number][] = [];
    if (pg && i.u === 'g') others.push(['pc', pg]); if (pg && i.u === 'pc') others.push(['g', 1 / pg]);
    if (i.u === 'tsp') others.push(['g', 1 / 2.5]); if (i.u === 'g') others.push(['tsp', 2.5]);
    for (const [o, f] of others) { if (stock >= i.q || !left[n + '|' + o]) continue; const take = Math.min(i.q - stock, left[n + '|' + o] * f); left[n + '|' + o] -= take / f; stock += take }
    return { ...i, stock, need: Math.max(0, i.q - stock) } });
}
/** Expand per-person skips into the portion weight skipped per day and slot. */
export function skipWeights(rows: { day: number; slot: string; w: number }[]): Skips {
  const out: Skips = {}; const all = ['drink', 'bf', 'fruit', 'lunch', 'snack', 'dinner'];
  for (const r of rows) for (const k of r.slot === 'all' ? all : [r.slot]) out[r.day + '.' + k] = (out[r.day + '.' + k] || 0) + r.w;
  return out;
}
/* ---------- pieces and grams ---------- */
/** Rough weight of one piece, for things people count (2 bananas, 3 onions). */
const PIECE: [RegExp, number][] = [[/^(ripe )?bananas?$|^nendran banana$/, 120], [/^raw bananas?$/, 200], [/^apples?$/, 180], [/^(oranges?|mosambi|sweet lime|kinnow)$/, 150], [/^guavas?$/, 150], [/^pears?$/, 180], [/^peach(es)?$/, 150],
  [/^plums?$/, 60], [/^kiwis?$/, 75], [/^(ripe )?mangoe?s?$/, 250], [/^raw mangoe?s?$/, 200], [/^sapotas?$|^chikoo$/, 100], [/^pomegranates?$/, 250], [/^papayas?$/, 1000], [/^raw papayas?$/, 800], [/^watermelons?$/, 3000], [/^muskmelons?$/, 1000],
  [/^pineapples?$/, 1200], [/^coconuts?$/, 400], [/^tender coconuts?$/, 1200], [/^avocados?$/, 200], [/^amlas?$/, 30], [/^lemons?$/, 60], [/^limes?$/, 50], [/^onions?$/, 150], [/^(small onions?|shallots?)$/, 15], [/^spring onions?$/, 20],
  [/^tomato(e?s)?$/, 100], [/^potato(e?s)?$/, 150], [/^sweet potato(e?s)?$/, 200], [/^carrots?$/, 80], [/^beetroots?$/, 150], [/^capsicums?$/, 150], [/^cucumbers?$/, 200], [/^brinjals?$|^eggplants?$/, 120], [/^drumsticks?$/, 60],
  [/^green chill(i|ies)$/, 5], [/^eggs?$/, 50], [/^cauliflowers?$/, 600], [/^cabbages?$/, 800], [/^bottle gourds?$/, 800], [/^sweet corn$|^corn cobs?$/, 250], [/^dates$/, 8], [/^figs?$|^fig \(anjeer\)$/, 40], [/^apricots?$/, 35],
  [/^strawberr(y|ies)$/, 12], [/^cherr(y|ies)$/, 8], [/^star fruits?$/, 90], [/^dragon fruits?$/, 350], [/^custard apples?/, 250], [/^pav$|^burger buns?$/, 50], [/^sliced bread$|^bread$/, 25], [/^chow chow$/, 300], [/^ivy gourds?$/, 15], [/^curry leaves$/, 0.3], [/^dry red chill(i|ies)$/, 1], [/^cardamoms?$|^green cardamom$/, 0.2], [/^cloves?$/, 0.1], [/^bay leaf$|^bay leaves$/, 0.2]];
export function pieceG(name: string): number | null { const n = name.toLowerCase().trim(); for (const [re, g] of PIECE) if (re.test(n)) return g; return null }
/** An amount in the unit the family prefers for this item, when it can be converted. */
export function inUnit(name: string, q: number, u: string, want?: string): { q: number; u: string } {
  const g = pieceG(name); if (!g || !want || want === u) return { q, u };
  if (u === 'g' && want === 'pc') return { q: q / g, u: 'pc' }; if (u === 'pc' && want === 'g') return { q: q * g, u: 'g' }; return { q, u };
}
/** What to actually buy: loose vegetables and fruit a little over what's needed; packets in the smallest usual pack that covers it
 * (or the family's own pack size when known). */
const PACKS: Record<string, number[]> = { g: [50, 100, 200, 250, 500, 1000, 2000, 5000], ml: [200, 500, 1000, 2000, 5000], tsp: [20, 40, 80, 200] };
export function buyAmount(n: string, q: number, u: string, cat: string, myPack?: number): { q: number; u: string; packs?: number; pack?: number; loose: boolean } {
  if (q <= 0) return { q: 0, u, loose: true };
  if (u === 'pc') return { q: Math.ceil(q - 1e-6), u, loose: true };
  // spoons are how recipes measure, not how shops sell: weigh them (liquids in ml)
  if (u === 'tsp' || u === 'tbsp') { const t = u === 'tbsp' ? q * 3 : q; const wet = /oil|vinegar|juice|essence|extract|sauce|syrup|water|milk|cream|wine/i.test(n) && !/ketchup|paste/i.test(n);
    return buyAmount(n, wet ? t * 5 : t * G_TSP, wet ? 'ml' : 'g', cat, myPack) }
  const loose = cat === 'veg' || cat === 'fruit' || cat === 'meat' || /leaves|coriander|mint|curry leaf/.test(n.toLowerCase());
  if (loose) { const step = q > 1000 ? 250 : 50; return { q: Math.ceil(q / step - 1e-6) * step, u, loose: true } }
  if (myPack && myPack > 0) { const packs = Math.ceil(q / myPack - 1e-6); return { q: packs * myPack, u, packs, pack: myPack, loose: false } }
  // tiny amounts of spices (saffron, mace) come in small packs; sauces and flours don't
  const tiny = cat === 'spice' && !/sauce|ketchup|paste|oil|vinegar|sugar|jaggery|honey|flour|salt/i.test(n);
  const ladder = tiny && u === 'g' && q < 10 ? [1, 2, 5, 10, 50] : tiny && u === 'ml' && q < 50 ? [10, 20, 50, 200] : PACKS[u] || []; const fit = ladder.find(p => p >= q - 1e-6);
  if (fit) return { q: fit, u, packs: 1, pack: fit, loose: false };
  const big = ladder[ladder.length - 1] || q; const packs = Math.ceil(q / big - 1e-6); return { q: packs * big, u, packs, pack: big, loose: false };
}
export function qty(q: number, u: string) {
  if (u === 'pc') { const n = Math.ceil(q - 1e-9); return n + (n === 1 ? ' pc' : ' pcs') }
  if (u === 'g') { if (q >= 1000) return (Math.round(q / 100) / 10) + ' kg'; const s = q < 50 ? 5 : 10; return Math.max(s, Math.round(q / s) * s) + ' g' }
  if (u === 'ml') { if (q >= 1000) return (Math.round(q / 100) / 10) + ' l'; return Math.max(10, Math.round(q / 10) * 10) + ' ml' }
  if (u === 'tsp') { if (q >= 3) return (Math.round(q / 3 * 2) / 2) + ' tbsp'; return (Math.round(q * 4) / 4) + ' tsp' }
  return q + ' ' + u;
}
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export interface PrepNeed { n: string; q: number; u: string }
export interface PrepTask { t: string; from: string[]; ids: string[]; need: PrepNeed[] }
export interface PrepGen { t: string; sub: string; need: PrepNeed[]; ids: string[] }
export interface PrepList { sun: PrepTask[]; eve: { lab: string; d: number; items: PrepTask[] }[]; gen: PrepGen[] }
export function prep(plan: Plan, lib: Library, s: Settings): PrepList {
  const L = lib.dishes; type Acc = { from: Set<string>; ids: Set<string>; need: Record<string, PrepNeed> };
  const sun: Record<string, Acc> = {}, eve: Record<string, { d: number; items: Record<string, Acc> }> = {};
  const P = portions(s), ds = +s.dinnerShare; const mult = (x: Dish) => P * (['l', 'w', 'r', 'br', 'sd'].includes(x.type) ? 1 + ds : 1);
  const acc = (): Acc => ({ from: new Set(), ids: new Set(), need: {} });
  // which of the dish's ingredients a prep step is about ("Soak the urad dal and rice" → urad dal, idli rice), for this family's portions
  const touch = (a: Acc, x: Dish, t: string) => { a.from.add(x.name); a.ids.add(x.id); const tl = t.toLowerCase();
    for (const i of x.ing) { const n = i.n.toLowerCase(); const last = n.split(' ').pop() || n; if (!(tl.includes(n) || (last.length >= 4 && new RegExp('\\b' + last.replace(/s$/, '') + 's?\\b').test(tl)))) continue;
      let u: string = i.u, q = i.q * mult(x); if (u === 'tbsp') { u = 'tsp'; q *= 3 } const k = n + '|' + u; (a.need[k] ??= { n: i.n, q: 0, u }).q += q } };
  plan.forEach((day, d) => { const ids = [day.bf, day.snack, ...(['main', 'rice', 'bread', 'side'] as const).map(k => day.lunch?.[k]), day.alt?.bf, day.alt?.lunch, day.alt?.snack].filter(Boolean) as string[];
    for (const id of ids.flatMap(i => L[i]?.parts?.length ? L[i].parts!.filter(p => L[p]) : [i])) { const x = L[id]; if (!x) continue; for (const p of x.prep || []) {
      if (p.k === 'S') touch(sun[p.t] ??= acc(), x, p.t);
      else { const lab = (d === 0 ? 'Sunday' : DAY_NAMES[d - 1]) + ' evening, for ' + DAY_NAMES[d]; const g = (eve[lab] ??= { d, items: {} }); touch(g.items[p.t] ??= acc(), x, p.t) } } } });
  const items = shopping(plan, lib, s), hasI = (n: string) => items.some(i => i.n.toLowerCase().includes(n)), gen: PrepGen[] = [];
  const amt = (re: RegExp): PrepNeed[] => items.filter(i => re.test(i.n.toLowerCase())).map(i => ({ n: i.n, q: i.q, u: i.u }));
  const ckDays = plan.map((day, d) => dayIds(day).some(id => has(L[id], 'ck')) ? DAY_NAMES[d].slice(0, 3) : null).filter(Boolean);
  if (ckDays.length) gen.push({ t: 'Portion the chicken by cooking day', sub: ckDays.join(', '), need: amt(/^chicken/), ids: [] });
  if (hasI('coconut')) gen.push({ t: 'Grate the coconut and freeze in daily portions', sub: '', need: amt(/^(grated )?coconut$/), ids: [] });
  if (hasI('ginger') && hasI('garlic')) gen.push({ t: 'Make ginger-garlic paste for the week', sub: '', need: amt(/^(ginger|garlic)$/), ids: [] });
  const chIds = [...new Set(plan.flatMap(day => [day.bf, day.snack, day.lunch?.main].flatMap(id => (id && L[id]?.chut) || [])))].filter(id => L[id]);
  if (chIds.length) gen.push({ t: "Make the week's chutneys", sub: chIds.map(id => L[id].name).join(', '), need: [], ids: chIds });
  if (hasI('onion')) gen.push({ t: 'Peel onions for the week', sub: '', need: amt(/^onions?$/), ids: [] });
  if (['coriander leaves', 'mint leaves', 'curry leaves', 'methi leaves', 'moringa leaves'].some(hasI)) gen.push({ t: 'Wash, dry and store the greens', sub: '', need: amt(/leaves$/), ids: [] });
  const out = (o: Record<string, Acc>) => Object.entries(o).map(([t, a]) => ({ t, from: [...a.from], ids: [...a.ids], need: Object.values(a.need) }));
  return { sun: out(sun), eve: Object.entries(eve).sort((a, b) => a[1].d - b[1].d).map(([lab, g]) => ({ lab, d: g.d, items: out(g.items) })), gen };
}

/** Week summary for the glance row. */
export function summary(plan: Plan, lib: Library, s: Settings) {
  const L = lib.dishes; const cnt = (f: (d: Day) => boolean) => plan.filter(f).length;
  return {
    chicken: cnt(d => lunchProt(L, d.lunch).includes('ck')), paneer: cnt(d => lunchProt(L, d.lunch).includes('pn')), sprouts: cnt(d => has(L[d.snack || ''], 'sp')),
    iron: cnt(d => dayIds(d).some(id => has(L[id], 'ir'))), calcium: cnt(d => dayIds(d).some(id => has(L[id], 'ca')) || d.drink === 'dr_butter'),
    onTarget: plan.filter(d => !flags(totals(d, lib, s), s).length).length
  };
}
export const isTreat = (d?: Dish) => has(d, 'tr');
export { has as hasTag, lunchProt };
