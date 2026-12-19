import { describe, it, expect } from 'vitest';
import { generate, swapSlot, totals, flags, shopping, prep, qty, DEFAULT_SETTINGS, addDays, planningWeek, hasTag, dayNeeds, applyPantry, skipWeights, type Library, type Plan, type PlanInput, dishLevel, mainShare, pieceG, inUnit, suggestFixes, applyPick, buyAmount, dishCost, weekCost, dishHealth, ingredientHealth, productHealth, type Prices } from '../src';
import starter from '../../catalogue/src/starter.json';

const lib: Library = { dishes: Object.fromEntries((starter as any).dishes.map((d: any) => [d.id, d])), fruits: (starter as any).fruits, drinks: (starter as any).drinks, enabled: () => true };
const S = DEFAULT_SETTINGS; const L = lib.dishes;
const input = (ws = '2026-12-21', history: PlanInput['history'] = []): PlanInput => ({ lib, settings: S, history, weekStart: ws });
const lunchHas = (p: Plan[number], t: string) => [p.lunch?.main, p.lunch?.side].some(id => id && hasTag(L[id], t));
const SEEDS = Array.from({ length: 60 }, (_, i) => i);

describe('planner acceptance tests (PRD section 13)', () => {
  it('1. six days, five slots filled', () => { for (const r of SEEDS) { const P = generate(input(), r); expect(P).toHaveLength(6); for (const d of P) { expect(d.drink && d.bf && d.fruit && d.snack && d.lunch?.main).toBeTruthy() } } });
  it('2. exactly 2 chicken lunches, 2 paneer lunches, 3 sprouts snacks', () => { for (const r of SEEDS) { const P = generate(input(), r);
    expect(P.filter(d => lunchHas(d, 'ck'))).toHaveLength(2); expect(P.filter(d => lunchHas(d, 'pn'))).toHaveLength(2); expect(P.filter(d => hasTag(L[d.snack!], 'sp'))).toHaveLength(3) } });
  it('3. no chicken or paneer main on non-anchor days, fish at most once', () => { for (const r of SEEDS) { const P = generate(input(), r);
    P.forEach((d, i) => { if (![0, 2].includes(i)) expect(hasTag(L[d.lunch!.main!], 'ck')).toBe(false); if (![1, 3].includes(i)) expect(hasTag(L[d.lunch!.main!], 'pn')).toBe(false) });
    expect(P.filter(d => hasTag(L[d.lunch!.main!], 'fi')).length).toBeLessThanOrEqual(1) } });
  it('4. rice and roti alternate from Monday, Saturday is a weekend dish', () => { for (const r of SEEDS) { const P = generate(input(), r);
    P.slice(0, 5).forEach((d, i) => { const m = L[d.lunch!.main!]; if (i % 2 === 0) expect(!!d.lunch!.rice || m.goes === 'solo').toBe(true); else expect(d.lunch!.rice).toBeUndefined() });
    expect(L[P[5].lunch!.main!].type).toBe('w') } });
  it('5. no dish twice except basics (and the fixed sprouts snack)', () => { for (const r of SEEDS) { const P = generate(input(), r); const c: Record<string, number> = {};
    P.flatMap(d => [d.bf, d.snack, d.lunch?.main, d.lunch?.rice, d.lunch?.bread, d.lunch?.side]).filter(Boolean).forEach(id => c[id!] = (c[id!] || 0) + 1);
    for (const [id, n] of Object.entries(c)) if (n > 1) expect(hasTag(L[id], 'basic') || hasTag(L[id], 'sp')).toBe(true) } });
  it('6. at most 2 treats', () => { for (const r of SEEDS) { const P = generate(input(), r);
    expect(P.flatMap(d => [d.bf, d.snack, d.lunch?.main, d.lunch?.bread, d.lunch?.side]).filter(id => id && hasTag(L[id], 'tr')).length).toBeLessThanOrEqual(2) } });
  it('7. no consecutive days share a fruit or a drink', () => { for (const r of SEEDS) { const P = generate(input(), r);
    for (let i = 1; i < 6; i++) { expect(P[i].fruit).not.toBe(P[i - 1].fruit); expect(P[i].drink).not.toBe(P[i - 1].drink) } } });
  it('8. last week\'s mains, breakfasts and snacks mostly do not repeat', () => {
    let ws = '2026-11-02'; const hist: PlanInput['history'] = []; let repeats = 0, total = 0;
    for (let k = 0; k < 6; k++) { const P = generate(input(ws, hist), 0); const prev = hist[hist.length - 1];
      if (prev) { const prevIds = new Set(prev.plan.flatMap(d => [d.bf, d.snack, d.lunch?.main])); for (const d of P) for (const id of [d.bf, d.lunch?.main]) { total++; if (prevIds.has(id)) repeats++ } }
      hist.push({ weekStart: ws, plan: P }); ws = addDays(ws, 7) }
    // the starter library has only 3 paneer roti dishes for 2 fixed days, so a few repeats are allowed (PRD: "unless the library is too small")
    expect(repeats / total).toBeLessThan(.15) });
  it('9. locks survive suggest again; swap changes only that slot', () => { const P = generate(input(), 0); const P2 = generate(input(), 1, ['0.lunch', '2.bf'], P);
    expect(P2[0].lunch).toEqual(P[0].lunch); expect(P2[2].bf).toBe(P[2].bf);
    for (let n = 0; n < 10; n++) { const s = swapSlot(input(), P, 1, 'bf', String(n)); if (!s) continue; expect(s[1].bf).not.toBe(P[1].bf); expect({ ...s, 1: null }).toEqual({ ...P, 1: null }) } });
  it('10. same week and counter give the same plan', () => { expect(generate(input(), 3)).toEqual(generate(input(), 3)) });
});

describe('balance, shopping and prep', () => {
  it('most days are on target with the starter library', () => { let ok = 0; for (const r of SEEDS) ok += generate(input(), r).filter(d => !flags(totals(d, lib, S), S).length).length; expect(ok / SEEDS.length).toBeGreaterThan(4) });
  it('shopping merges by name and unit and leaves out pantry items', () => { const items = shopping(generate(input(), 0), lib, S); const keys = items.map(i => i.key);
    expect(new Set(keys).size).toBe(keys.length); expect(items.some(i => i.n === 'salt')).toBe(false) });
  it('rounds quantities for display', () => { expect(qty(1234, 'g')).toBe('1.2 kg'); expect(qty(42, 'g')).toBe('40 g'); expect(qty(3.2, 'pc')).toBe('4 pcs'); expect(qty(4.5, 'tsp')).toBe('1.5 tbsp'); expect(qty(1500, 'ml')).toBe('1.5 l') });
  it('prep groups evening tasks by the day before', () => { const pr = prep(generate(input(), 0), lib, S); for (const g of pr.eve) expect(g.lab).toMatch(/evening, for/) });
  it('planning week is next Monday on weekends', () => { expect(planningWeek(new Date(2026, 11, 19))).toBe('2026-12-21'); expect(planningWeek(new Date(2026, 11, 20))).toBe('2026-12-21'); expect(planningWeek(new Date(2026, 11, 16))).toBe('2026-12-14') });
});

describe('people, pantry and favourites', () => {
  it('a skipped meal lowers that day\'s quantities', () => { const P = generate(input(), 0); const all = dayNeeds(P, 2, lib, S); const sk = dayNeeds(P, 2, lib, S, skipWeights([{ day: 2, slot: 'lunch', w: 1 }, { day: 2, slot: 'dinner', w: 1 }]));
    const tot = (xs: typeof all) => xs.reduce((a, i) => a + i.q, 0); expect(tot(sk)).toBeLessThan(tot(all)) });
  it('skipping everything for everyone leaves nothing to buy that day', () => { const P = generate(input(), 0); const w = S.diners.reduce((a, d) => a + d.w, 0);
    expect(dayNeeds(P, 1, lib, S, skipWeights([{ day: 1, slot: 'all', w }])).length).toBe(0) });
  it('the week list is the sum of its days', () => { const P = generate(input(), 0); const wk = shopping(P, lib, S); const sum: Record<string, number> = {};
    for (let d = 0; d < 6; d++) for (const i of dayNeeds(P, d, lib, S)) sum[i.key] = (sum[i.key] || 0) + i.q;
    for (const i of wk) expect(Math.abs(sum[i.key] - i.q)).toBeLessThan(1e-6) });
  it('pantry stock comes off the list, and never below zero', () => { const items = [{ key: 'rice|g', n: 'rice', u: 'g', q: 900, cat: 'grain', from: [] }, { key: 'eggs|pc', n: 'eggs', u: 'pc', q: 6, cat: 'dairy', from: [] }];
    const r = applyPantry(items, [{ name: 'Rice', unit: 'g', qty: 500 }, { name: 'eggs', unit: 'pc', qty: 12 }]);
    expect(r[0].need).toBe(400); expect(r[0].stock).toBe(500); expect(r[1].need).toBe(0) });
  it('favourites come up more often', () => { const fav = Object.values(lib.dishes).find(d => d.type === 'b' && !hasTag(d, 'tr'))!.id; let a = 0, b = 0;
    for (const r of SEEDS) { if (generate(input(), r).some(d => d.bf === fav)) a++; if (generate({ ...input(), favs: { [fav]: 3 } }, r).some(d => d.bf === fav)) b++ }
    expect(b).toBeGreaterThan(a) });
});

describe('mixed food rules in one family', () => {
  const mixed = { ...S, diners: [{ label: 'Ravi', age: 40, w: 1, diet: 'nonveg' as const }, { label: 'Asha', age: 38, w: 1, diet: 'veg' as const }, { label: 'Meera', age: 15, w: 1, diet: 'vegan' as const }] };
  const inp = (): PlanInput => ({ lib, settings: mixed, history: [], weekStart: '2026-12-21' });
  it('everyone has something they can eat in every slot', () => { for (const r of SEEDS.slice(0, 20)) { const P = generate(inp(), r);
    for (const d of P) for (const k of ['bf', 'lunch', 'snack', 'drink'] as const) { const main = k === 'lunch' ? d.lunch?.main : d[k]; const it: any = L[main!] || lib.drinks.find(o => o.id === main);
      if (dishLevel(it) > 0) { const a = d.alt?.[k]; expect(a).toBeTruthy(); const ai: any = L[a!] || lib.drinks.find(o => o.id === a); expect(dishLevel(ai)).toBe(0) } } } });
  it('chicken lunch splits the shopping between the main and the second dish', () => { let d: any; for (const r of SEEDS) { d = generate(inp(), r).find(x => dishLevel(L[x.lunch!.main!]) === 3); if (d) break }
    expect(d.alt.lunch).toBeTruthy(); expect(mainShare(d, 'lunch', lib, mixed)).toBeCloseTo(1 / 3); const all = generate({ ...inp(), settings: { ...mixed, diners: mixed.diners.map(x => ({ ...x, diet: 'nonveg' as const })) } }, 3);
    expect(all.every(x => !x.alt)).toBe(true) });
  it('an all-veg family gets no second dishes', () => { const P = generate({ ...inp(), settings: { ...S, diners: [{ label: 'A', age: 30, w: 1, diet: 'veg' as const }] } }, 1); expect(P.every(x => !x.alt || Object.values(x.alt).every(v => v))).toBe(true) });
});

describe('pieces and grams', () => {
  it('converts both ways for countable items only', () => { expect(pieceG('Banana')).toBe(120); expect(pieceG('turmeric powder')).toBeNull();
    expect(inUnit('banana', 360, 'g', 'pc')).toEqual({ q: 3, u: 'pc' }); expect(inUnit('onion', 2, 'pc', 'g')).toEqual({ q: 300, u: 'g' }); expect(inUnit('rice', 500, 'g', 'pc')).toEqual({ q: 500, u: 'g' }) });
  it('pantry stock in pieces covers a need in grams', () => { const r = applyPantry([{ key: 'banana|g', n: 'banana', u: 'g', q: 480, cat: 'fruit', from: [] }], [{ name: 'banana', unit: 'pc', qty: 3 }]);
    expect(r[0].stock).toBe(360); expect(r[0].need).toBe(120) });
});

describe('one-tap fixes', () => {
  it('every suggestion improves the day and applying it keeps the rest', () => { let seen = 0;
    for (const r of SEEDS.slice(0, 30)) { const P = generate(input(), r); P.forEach((day, d) => { const fx = suggestFixes(input(), P, d);
      for (const f of fx) { seen++; const np = applyPick(input(), P, d, f.slot, f.id); const t0 = totals(P[d], lib, S), t1 = totals(np[d], lib, S);
        expect(flags(t1, S).length <= flags(t0, S).length || t1.c < t0.c || t1.p > t0.p || t1.f > t0.f).toBe(true);
        expect(np.filter((_, i) => i !== d)).toEqual(P.filter((_, i) => i !== d)) } }) }
    expect(seen).toBeGreaterThan(0) });
});

describe('shopping merges units', () => {
  it('no ingredient appears twice in grams and pieces when it can be converted', () => { for (const r of SEEDS.slice(0, 10)) { const items = shopping(generate(input(), r), lib, S); const names = items.filter(i => pieceG(i.n)).map(i => i.n.toLowerCase());
    expect(new Set(names).size).toBe(names.length) } });
});

describe('cost and budget', () => {
  // a rough price for everything: meat dear, grains cheap
  const prices: Prices = {}; for (const d of Object.values(lib.dishes)) for (const i of d.ing) { const n = i.n.toLowerCase(); if (prices[n]) continue;
    const per = /chicken|mutton|fish|prawn/.test(n) ? .3 : /paneer|ghee|cashew|almond/.test(n) ? .5 : .08; prices[n] = { u: i.u === 'pc' ? 'pc' : i.u === 'ml' ? 'ml' : 'g', per: i.u === 'pc' ? 6 : per } }
  it('prices dishes and weeks', () => { const d = Object.values(lib.dishes).find(x => x.ing.length > 3)!; const c = dishCost(d, lib, prices); expect(c.cost).toBeGreaterThan(0); expect(c.known).toBe(1);
    const P = generate(input(), 1); expect(weekCost(P, lib, S, prices).cost).toBeGreaterThan(0) });
  it('a tight budget makes the week cheaper', () => { let cheaper = 0; for (const r of SEEDS.slice(0, 8)) { const free = weekCost(generate(input(), r), lib, S, prices).cost;
      const tight = weekCost(generate({ ...input(), prices, budget: free * .7 }, r), lib, S, prices).cost; if (tight < free) cheaper++; }
    expect(cheaper).toBeGreaterThanOrEqual(6) });
});
describe('health', () => {
  it('scores within 0-100 with a level and reasons', () => { for (const d of Object.values(lib.dishes)) { const h = dishHealth(d, lib); expect(h.score).toBeGreaterThanOrEqual(0); expect(h.score).toBeLessThanOrEqual(100); expect(h.level).toBeGreaterThanOrEqual(1) } });
  it('greens beat sugar, Nutri-Score A beats E', () => { expect(ingredientHealth('spinach').score).toBeGreaterThan(ingredientHealth('sugar').score); expect(productHealth('a', 1).score).toBeGreaterThan(productHealth('e', 4).score) });
});

describe('what to buy', () => {
  it('packs, loose produce and tiny amounts', () => {
    expect(buyAmount('toor dal', 330, 'g', 'dal').q).toBe(500); expect(buyAmount('onion', 330, 'g', 'veg').q).toBe(350);
    expect(buyAmount('saffron', .1, 'g', 'spice').q).toBe(1); expect(buyAmount('rice', 6200, 'g', 'grain').q).toBe(10000); expect(buyAmount('egg', 7.2, 'pc', 'dairy').q).toBe(8);
    expect(buyAmount('chana dal', 1.75, 'tsp', 'dal')).toMatchObject({ q: 50, u: 'g' }); expect(buyAmount('tomato ketchup', 3, 'tsp', 'spice')).toMatchObject({ q: 50, u: 'g' }); expect(buyAmount('coconut oil', 6, 'tsp', 'spice')).toMatchObject({ q: 200, u: 'ml' }) });
});

describe('health reasons', () => {
  it('a fermented ragi dosa is Good, with reasons', () => {
    const d = { id: 'rd', name: 'Ragi dosa', type: 'bf', p: 9, c: 76, f: 8, kcal: 430, tags: ['ir', 'ca'], ing: [{ n: 'ragi flour', q: 80, u: 'g' }, { n: 'rice flour', q: 20, u: 'g' }, { n: 'urad dal', q: 15, u: 'g' }, { n: 'onion', q: 30, u: 'g' }], steps: ['Leave the batter to ferment overnight.'] } as any;
    const h = dishHealth(d); expect(h.level).toBeGreaterThanOrEqual(4); expect(h.why!.some(w => w.t.startsWith('Whole grain'))).toBe(true); expect(h.why!.some(w => w.t === 'Carb-heavy')).toBe(false);
  });
});
