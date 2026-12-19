import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CATEGORIES, category, ingredientHealth, pieceG, productHealth, qty, shopping } from '@family-menu/planner';
import { HealthMeter, notify } from '../lib/extras';
import { BillScanSheet } from './BillScan';
import { useWeek, weekSkips } from '../lib/data';
import { ingPic } from '../lib/pic';
import { useApp } from '../App';
import { supabase } from '../lib/supabase';
import type { FamilyData, PantryRow } from '../lib/data';
import { Art, CloseBtn, Icon, useSheet, useToast } from '../lib/ui';

const UNITS: [PantryRow['unit'], string][] = [['g', 'g'], ['ml', 'ml'], ['pc', 'pcs'], ['tsp', 'tsp']];
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const refresh = (qc: ReturnType<typeof useQueryClient>, fid: string) => qc.invalidateQueries({ queryKey: ['family', fid] });

/** Usual pack size for an ingredient: what a family typically buys at once. */
export function packSize(name: string, unit: string): number {
  const n = name.toLowerCase();
  if (unit === 'pc') return /egg/.test(n) ? 12 : /banana/.test(n) ? 6 : /onion|potato|tomato/.test(n) ? 6 : /watermelon|muskmelon|papaya/.test(n) ? 1 : /coconut$|cabbage|cauliflower|pumpkin|pineapple|watermelon|papaya/.test(n) ? 1 : /lemon|lime|green chilli|dry red chilli|cardamom|clove|bay leaf|star anise/.test(n) ? 10 : 6;
  if (unit === 'tsp') return 20;                                          // spices measured in spoons: a 50 g pack is about 20 tsp
  if (unit === 'ml') return /oil/.test(n) ? 1000 : /milk|curd|buttermilk/.test(n) ? 1000 : /coconut milk|cream/.test(n) ? 200 : /vinegar|sauce|soy/.test(n) ? 200 : 500;
  // grams
  if (/basmati|rice$|raw rice|idli rice|sona|ponni|atta|wheat flour/.test(n)) return 5000;
  if (/sugar|salt|jaggery|maida|besan|rava|sooji|rice flour|ragi|poha|dal|chana|rajma|gram|lentil|peas$|oats|ghee/.test(n)) return n.includes('ghee') ? 500 : 1000;
  if (/powder|masala|seeds|pepper|cinnamon|clove|cardamom|saffron|asafoetida|hing|nutmeg|mace|kasuri|fenugreek/.test(n)) return n.includes('saffron') ? 1 : 50;
  if (/onion|potato|tomato/.test(n)) return 1000;
  if (/chicken|mutton|fish|prawn|beef|pork|keema/.test(n)) return 1000;
  if (/paneer|butter|cheese|curd|yogurt/.test(n)) return n.includes('curd') ? 500 : 200;
  if (/leaves|coriander|mint|curry leaf|methi/.test(n)) return 100;
  if (/ginger|garlic|green chilli/.test(n)) return 250;
  if (/cashew|almond|raisin|peanut|walnut|pistachio|dates|coconut/.test(n)) return n.includes('coconut') ? 200 : 250;
  if (/tamarind/.test(n)) return 250;
  return 500;
}
/** Every ingredient the library uses with the unit most recipes measure it in. */
export function ingredientUnits(fd: FamilyData) {
  const c: Record<string, Record<string, number>> = {}; const add = (n: string, u: string) => { const k = n.toLowerCase().trim(); u = u === 'tbsp' ? 'tsp' : u; (c[k] ??= {})[u] = (c[k][u] || 0) + 1 };
  for (const d of Object.values(fd.lib.dishes)) for (const i of d.ing) add(i.n, i.u);
  for (const f of fd.lib.fruits) add(f.name, f.u); for (const d of fd.lib.drinks) for (const i of d.ing) add(i.n, i.u);
  return Object.entries(c).map(([n, us]) => ({ n, u: Object.entries(us).sort((a, b) => b[1] - a[1])[0][0] as PantryRow['unit'] })).sort((a, b) => a.n.localeCompare(b.n));
}
const G_PER_TSP = 2.5;
/** The family's chosen unit (g or pcs) for an item, saved for everyone. */
export const prefUnit = (fd: FamilyData, name: string): string | undefined => (fd.settingsRow?.unit_prefs || {})[name.toLowerCase().trim()];
/** Saves for the family; the screen changes at once (the server catches up in the background). */
export async function savePref(fid: string, name: string, unit: 'g' | 'pc', qc?: ReturnType<typeof useQueryClient>) {
  const k = name.toLowerCase().trim();
  qc?.setQueryData(['family', fid], (raw: any) => raw ? { ...raw, settingsRow: { ...raw.settingsRow, unit_prefs: { ...(raw.settingsRow?.unit_prefs || {}), [k]: unit } } } : raw);
  await supabase.rpc('set_unit_pref', { p_family: fid, p_name: name, p_unit: unit }) }
/** g ⇄ pcs switch, shown only for things people count (bananas, onions, eggs). */
export function UnitSwitch({ name, unit, onPick }: { name: string; unit: string; onPick: (u: 'g' | 'pc') => void }) {
  if (!pieceG(name) || (unit !== 'g' && unit !== 'pc')) return <span>{unit === 'pc' ? 'pcs' : unit}</span>;
  return <span className="unit-sw" role="group" aria-label={'Unit for ' + name}>{(['pc', 'g'] as const).map(u => <button key={u} type="button" aria-pressed={unit === u} onClick={() => unit !== u && onPick(u)}>{u === 'pc' ? 'pcs' : 'g'}</button>)}</span>;
}
export const packLabel = (q: number, u: string) => u === 'g' ? (q >= 1000 ? q / 1000 + ' kg' : q + ' g') : u === 'ml' ? (q >= 1000 ? q / 1000 + ' l' : q + ' ml') : u === 'pc' ? q + ' pcs' : Math.round(q * G_PER_TSP) + ' g';

/** Every ingredient name the library uses, for suggestions. */
export function ingredientNames(fd: FamilyData) {
  const s = new Set<string>(); for (const d of Object.values(fd.lib.dishes)) for (const i of d.ing) s.add(i.n.toLowerCase());
  for (const f of fd.lib.fruits) s.add(f.name.toLowerCase()); for (const d of fd.lib.drinks) for (const i of d.ing) s.add(i.n.toLowerCase());
  return [...s].sort();
}

/** Add stock: increases an existing row with the same name and unit, or creates one. */
export async function addStock(fid: string, uid: string, fd: FamilyData, items: { n: string; u: string; q: number }[]) {
  for (const it of items) {
    const u = (it.u === 'tbsp' ? 'tsp' : it.u) as PantryRow['unit']; const q = it.u === 'tbsp' ? it.q * 3 : it.q; const name = it.n.toLowerCase().trim();
    // one line per thing: same name in another unit is converted into the existing line
    let ex = fd.pantry.find(p => normName(p.name) === normName(name) && p.unit === u); let add = q;
    if (!ex) { const o = fd.pantry.find(p => normName(p.name) === normName(name) && convert(name, 1, u, p.unit) != null); if (o) { ex = o; add = convert(name, q, u, o.unit)! } }
    const { error } = ex ? await supabase.from('pantry_items').update({ qty: Math.round((ex.qty + add) * 100) / 100, updated_by: uid }).eq('id', ex.id)
      : await supabase.from('pantry_items').insert({ family_id: fid, name, unit: u, qty: Math.round(q * 100) / 100, updated_by: uid });
    if (error) throw error;
  }
}

/** "Tomatoes" and "tomato" are one thing. */
export const normName = (n: string) => { const x = n.toLowerCase().trim(); return x.endsWith('oes') ? x.slice(0, -2) : x.endsWith('ies') ? x.slice(0, -3) + 'y' : x.length > 4 && x.endsWith('s') && !x.endsWith('ss') ? x.slice(0, -1) : x };
/** Amount in another unit when it can be worked out (pieces ⇄ grams for countable things, teaspoons ⇄ grams). */
export function convert(n: string, q: number, from: string, to: string): number | null {
  if (from === to) return q; const g = pieceG(n);
  if (g && from === 'pc' && to === 'g') return q * g; if (g && from === 'g' && to === 'pc') return q / g;
  if (from === 'tsp' && to === 'g') return q * G_PER_TSP; if (from === 'g' && to === 'tsp') return q / G_PER_TSP; return null;
}
/** Undo for addStock: takes the same amounts back out (never below zero). */
export async function takeStock(fid: string, uid: string, items: { n: string; u: string; q: number }[]) {
  const { data } = await supabase.from('pantry_items').select('id,name,unit,qty').eq('family_id', fid);
  for (const it of items) {
    const u = it.u === 'tbsp' ? 'tsp' : it.u; const q = it.u === 'tbsp' ? it.q * 3 : it.q;
    const ex = (data || []).find((p: any) => p.name.toLowerCase() === it.n.toLowerCase().trim() && p.unit === u); if (!ex) continue;
    const left = Math.round((+ex.qty - q) * 100) / 100;
    if (left <= 0.001) await supabase.from('pantry_items').delete().eq('id', ex.id); else await supabase.from('pantry_items').update({ qty: left, updated_by: uid }).eq('id', ex.id);
  }
}

export function PantryView() {
  const { fd, fid, uid, ws } = useApp(); const toast = useToast(); const qc = useQueryClient(); const { open } = useSheet(); const [q, setQ] = useState(''); const w = useWeek(fd, ws);
  const list = fd.pantry.filter(p => !q.trim() || p.name.includes(q.trim().toLowerCase()));
  // what this week's menu needs of each thing, to spot what is short
  const need = useMemo(() => { const m: Record<string, { q: number; u: string }> = {}; if (!w) return m; for (const i of shopping(w.plan, fd.lib, fd.settings, weekSkips(fd, ws))) m[i.n.toLowerCase() + '|' + i.u] = { q: i.q, u: i.u }; return m }, [w, fd, ws]);
  const shortBy = (p: PantryRow) => { const g = pieceG(p.name); let n = need[p.name + '|' + p.unit]?.q || 0;
    if (!n && g && p.unit === 'pc' && need[p.name + '|g']) n = need[p.name + '|g'].q / g; if (!n && g && p.unit === 'g' && need[p.name + '|pc']) n = need[p.name + '|pc'].q * g;
    return n > p.qty + 1e-6 ? n - p.qty : 0 };
  const isLow = (p: PantryRow) => p.low_at > 0 && p.qty <= p.low_at; const low = fd.pantry.filter(p => isLow(p) && !shortBy(p)); const short = fd.pantry.filter(p => shortBy(p) > 0);
  // tidy up: duplicates of the same thing (curry leaves in pieces and in grams) become one line
  useEffect(() => { const groups: Record<string, PantryRow[]> = {}; for (const p of fd.pantry) (groups[normName(p.name)] ??= []).push(p);
    const jobs = Object.values(groups).filter(g => g.length > 1).map(async g => { const main = g.reduce((a, b) => (convert(a.name, a.qty, a.unit, 'g') ?? a.qty) >= (convert(b.name, b.qty, b.unit, 'g') ?? b.qty) ? a : b);
      let total = main.qty; const drop: string[] = []; for (const o of g) { if (o.id === main.id) continue; const c = convert(o.name, o.qty, o.unit, main.unit); if (c == null) continue; total += c; drop.push(o.id) }
      if (!drop.length) return; await supabase.from('pantry_items').update({ qty: Math.round(total * 100) / 100, updated_by: uid }).eq('id', main.id); await supabase.from('pantry_items').delete().in('id', drop) });
    if (jobs.length) Promise.all(jobs).then(() => refresh(qc, fid)).catch(() => { }) }, [fd.pantry.map(p => p.id + p.qty).join()]);
  useEffect(() => { if (!short.length) return; const names = short.map(p => p.name).sort();
    notify(fid, { kind: 'short', title: names.length === 1 ? `${cap(names[0])} is short for this week` : `${names.length} pantry items are short for this week`, body: `You have less ${names.slice(0, 4).join(', ')}${names.length > 4 ? '…' : ''} than this week's menu needs. The rest is already on your shopping list.`, link: 'shop', dedupe: `short-${new Date().toISOString().slice(0, 10)}` }).catch(() => { }) }, [w ? short.map(p => p.name).join() : '', ws]);
  // items already sent to the list this week stay out of "Needs more"
  const sentKey = 'familymenu.sent.' + fid + '.' + ws; const [sent, setSent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(sentKey) || '[]') } catch { return [] } });
  const [going, setGoing] = useState<string[]>([]);
  async function toList(p: PantryRow) {
    const u = p.unit; const pack = packSize(p.name, u as any); const key = p.name + '|' + u; const short = shortBy(p);
    setGoing(g => [...g, p.id]);
    try {
      // already on the list? add to it instead of making a second line
      const { data: ex } = await supabase.from('shop_extra').select('id,qty').eq('family_id', fid).eq('week_start', ws).eq('name', p.name).eq('unit', u).maybeSingle();
      let msg = '';
      if (ex) { await supabase.from('shop_extra').update({ qty: +ex.qty + pack }).eq('id', ex.id); msg = `${cap(p.name)}: ${packLabel(pack, u as any)} more on your shopping list` }
      else if (short > 0) { const q = Math.max(pack, Math.ceil(short / pack) * pack); await supabase.from('shop_edits').upsert({ family_id: fid, week_start: ws, item_key: key, qty: q, updated_at: new Date().toISOString() }); msg = `${cap(p.name)}: ${packLabel(q, u as any)} on your shopping list` }
      else { const { error } = await supabase.from('shop_extra').insert({ family_id: fid, week_start: ws, name: p.name, qty: pack, unit: u }); if (error) throw error; msg = `${cap(p.name)} added to your shopping list (${packLabel(pack, u as any)})` }
      qc.invalidateQueries({ queryKey: ['shop_extra', fid, ws] }); qc.invalidateQueries({ queryKey: ['shop_edits', fid, ws] });
      dispatchEvent(new CustomEvent('fm-cart')); toast(msg);
      setTimeout(() => { const n = [...sent, p.name]; setSent(n); try { localStorage.setItem(sentKey, JSON.stringify(n)) } catch { /* private mode */ } setGoing(g => g.filter(x => x !== p.id)) }, 650);
    } catch (e) { setGoing(g => g.filter(x => x !== p.id)); toast('Could not add: ' + (e as Error).message) }
  }
  const show = (p: PantryRow) => qty(p.qty, p.unit);
  const addSheet = (el: Element) => open(<AddItemsSheet title="Add to the pantry" intro="Search for what you have at home and tap Add. Add as many as you like."
    already={n => fd.pantry.some(p => p.name === n)} onAdd={async (n, u, qn) => { try { await addStock(fid, uid, fd, [{ n, u, q: qn }]); await refresh(qc, fid); toast(`${cap(n)} added (${packLabel(qn, u)})`) } catch (e) { toast('Could not add: ' + (e as Error).message); throw e } }} />, el);
  return <>
    <div className="ph"><div><h1>Pantry</h1><p>What you have at home. When you mark a day as cooked, its ingredients come out of here, and the shopping list only asks for what's missing.</p></div>
      <div className="acts"><button className="btn" onClick={e => open(<BillScanSheet />, e.currentTarget)}><Icon n="camera" />Scan a bill</button><button className="btn p" onClick={e => addSheet(e.currentTarget)}><Icon n="plus" />Add items</button></div></div>
    {(() => { const sh = short.filter(p => !sent.includes(p.name)), lo = low.filter(p => !sent.includes(p.name)); if (!sh.length && !lo.length) return null;
      return <section className="needmore" aria-label="Needs more"><h2><Icon n="bell" />Needs more<span className="n">{sh.length + lo.length}</span></h2>
      {sh.map(p => <div key={p.id} className={'nm-row' + (going.includes(p.id) ? ' sending' : '')}><Art svg={ingPic(p.name, fd)} /><div><b>{cap(p.name)}</b><span>You have {qty(p.qty, p.unit)}; this week's menu needs {qty(p.qty + shortBy(p), p.unit)}.</span></div>
        <button className="btn p sm" disabled={going.includes(p.id)} onClick={() => toList(p)}><Icon n="cart" />Add to shopping list</button><span className="fly" aria-hidden="true"><Icon n="cart" /></span></div>)}
      {lo.map(p => <div key={p.id} className={'nm-row' + (going.includes(p.id) ? ' sending' : '')}><Art svg={ingPic(p.name, fd)} /><div><b>{cap(p.name)}</b><span>Running low: {qty(p.qty, p.unit)} left (reminder at {qty(p.low_at, p.unit)}).</span></div>
        <button className="btn p sm" disabled={going.includes(p.id)} onClick={() => toList(p)}><Icon n="cart" />Add to shopping list</button><span className="fly" aria-hidden="true"><Icon n="cart" /></span></div>)}
    </section> })()}
    {fd.pantry.length > 8 && <label className="search" style={{ marginBottom: 14 }}><Icon n="search" /><input type="search" placeholder="Find something in your pantry" value={q} onChange={e => setQ(e.target.value)} /></label>}
    <div className="cols">{CATEGORIES.map(([k, l], gi) => { const g = list.filter(p => category(p.name) === k).sort((a, b) => a.name.localeCompare(b.name)); if (!g.length) return null;
      return <section key={k} className="grp plist" style={{ ['--i' as any]: gi }}><h2><span className="dot" />{l}<span className="n">{g.length}</span></h2>
        {g.map(p => <button key={p.id} className={'row prow2' + (isLow(p) ? ' low' : '')} onClick={e => open(<PantryItemSheet p={p} />, e.currentTarget)} aria-label={`${cap(p.name)}, ${show(p)}${isLow(p) ? ', running low' : ''}. Open to change`}>
          <Art svg={ingPic(p.name, fd)} /><span className="nm">{cap(p.name)}{shortBy(p) > 0 ? <small className="lowtag"><Icon n="bell" />Short for this week</small> : isLow(p) && <small className="lowtag"><Icon n="bell" />Running low</small>}<HealthMeter h={ingredientHealth(p.name)} size="sm" /></span><span className="q">{show(p)}</span><Icon n="right" /></button>)}</section> })}
      {!fd.pantry.length && <div className="empty"><p>Your pantry is empty.</p><p>Add what you have at home, or swipe items right on the shopping list after you shop.</p><button className="btn p" onClick={e => addSheet(e.currentTarget)}><Icon n="plus" />Add items</button></div>}</div>
  </>;
}

/** One pantry item, in a big clear panel: how much is at home, and when to remind you to buy more. */
function PantryItemSheet({ p }: { p: PantryRow }) {
  const { fd, fid, uid } = useApp(); const { close } = useSheet(); const toast = useToast(); const qc = useQueryClient(); const g = pieceG(p.name);
  const [u, setU] = useState<PantryRow['unit']>(p.unit); const [v, setV] = useState(String(p.qty)); const [low, setLow] = useState(p.low_at ? String(p.low_at) : ''); const [sure, setSure] = useState(false);
  const conv = (x: number, from: string, to: string) => from === to || !g ? x : to === 'pc' ? Math.round(x / g * 10) / 10 : Math.round(x * g);
  const step = u === 'pc' ? 1 : u === 'tsp' ? 5 : (+v >= 1000 ? 250 : 50);
  const ul = u === 'pc' ? 'pieces' : u === 'g' ? 'grams' : u === 'tsp' ? 'teaspoons' : 'ml';
  const pick = (nu: 'g' | 'pc') => { if (nu === u) return; setV(String(conv(+v || 0, u, nu))); if (low) setLow(String(conv(+low, u, nu))); setU(nu); savePref(fid, p.name, nu, qc) };
  async function save() { const n = +v; if (!(n >= 0)) return toast('Enter how much you have');
    const patch = { qty: n, unit: u, low_at: +low > 0 ? +low : 0, updated_by: uid };
    qc.setQueryData(['family', fid], (raw: any) => raw ? { ...raw, pantry: raw.pantry.map((r: PantryRow) => r.id === p.id ? { ...r, ...patch } : r) } : raw); close();
    const { error } = await supabase.from('pantry_items').update(patch).eq('id', p.id); if (error) toast('Could not save: ' + error.message); else toast(cap(p.name) + ' updated'); refresh(qc, fid) }
  async function del() { if (!sure) return setSure(true); close(); const { error } = await supabase.from('pantry_items').delete().eq('id', p.id); if (error) return toast(error.message); refresh(qc, fid); toast(cap(p.name) + ' taken out of the pantry') }
  return <div className="itemsheet"><div className="sh-top plain"><CloseBtn /><Art svg={ingPic(p.name, fd)} /><h2>{cap(p.name)}</h2></div>
    <div className="in">
      <label className="bigq-label" htmlFor="pq-big">How much is at home</label>
      <div className="bigq"><button type="button" className="stepb" aria-label="Less" onClick={() => setV(String(Math.max(0, Math.round(((+v || 0) - step) * 10) / 10)))}>−</button>
        <input id="pq-big" type="number" inputMode="decimal" min="0" step="any" value={v} onChange={e => setV(e.target.value)} />
        <button type="button" className="stepb" aria-label="More" onClick={() => setV(String(Math.round(((+v || 0) + step) * 10) / 10))}>+</button></div>
      <div className="bigunit">{g && (u === 'g' || u === 'pc') ? <div className="seg big" role="group" aria-label="Unit">{(['pc', 'g'] as const).map(k => <button key={k} aria-pressed={u === k} onClick={() => pick(k)}>{k === 'pc' ? 'Pieces' : 'Grams'}</button>)}</div> : <span className="unitname">{ul}</span>}
        {g && <small>One piece is about {g} g</small>}</div>
      <div className="remind"><h3><Icon n="bell" />Remind me when it runs low</h3>
        <p>When you have this much or less, it shows under <b>Running low</b> at the top of your pantry, so you remember to buy more.</p>
        <div className="custom-row"><label className="pq"><input type="number" min="0" step="any" inputMode="decimal" placeholder="e.g. 200" value={low} onChange={e => setLow(e.target.value)} aria-label={'Remind me at this amount, in ' + ul} /><span>{ul}</span></label>
          {low && <button className="lnk" onClick={() => setLow('')}>No reminder</button>}</div></div>
      <PriceBox name={p.name} unit={p.unit} />
      <div className="sh-acts col"><button className="btn p big" onClick={save}>Save</button>
        <button className="btn g" onClick={del}><Icon n="trash" />{sure ? 'Tap again to take it out' : 'Take out of the pantry'}</button></div>
    </div></div>;
}

/** A big, searchable "add" panel used by the pantry and the shopping list. Tap Add on as many items as you like. */
export function AddItemsSheet({ title, intro, onAdd, already }: { title: string; intro: string; onAdd: (n: string, u: PantryRow['unit'], q: number) => Promise<void>; already: (n: string) => boolean }) {
  const { fd } = useApp(); const [q, setQ] = useState(''); const [cat, setCat] = useState('all'); const [busy, setBusy] = useState(''); const [added, setAdded] = useState<string[]>([]);
  const [custom, setCustom] = useState({ qty: '', unit: 'g' as PantryRow['unit'] });
  const list = useMemo(() => ingredientUnits(fd).map(x => { const w = prefUnit(fd, x.n); return pieceG(x.n) && (w === 'g' || w === 'pc') && (x.u === 'g' || x.u === 'pc') ? { ...x, u: w as PantryRow['unit'] } : x }), [fd]);
  const t = q.trim().toLowerCase();
  const shown = list.filter(x => (!t || x.n.includes(t)) && (cat === 'all' || category(x.n) === cat)).slice(0, t ? 40 : 30);
  const exact = list.some(x => x.n === t);
  // brands and packs from the shared product library
  const [prods, setProds] = useState<Product[]>([]);
  useEffect(() => { if (t.length < 2) { setProds([]); return } const h = setTimeout(async () => { const like = `%${t.replace(/[%_,()]/g, ' ')}%`;
    const { data } = await supabase.from('products').select('id,name,brand,ingredient,pack_qty,pack_unit,image_url,image_credit,nutriscore,nova,health,health_notes,status').or(`name.ilike.${like},brand.ilike.${like},ingredient.ilike.${like}`).limit(12);
    setProds((data || []) as Product[]) }, 250); return () => clearTimeout(h) }, [t]);
  const addProduct = (p: Product) => add(p.ingredient || p.name.toLowerCase(), (p.pack_unit || 'g') as PantryRow['unit'], p.pack_qty || packSize(p.ingredient || p.name, (p.pack_unit || 'g') as any));
  const add = async (n: string, u: PantryRow['unit'], qn: number) => { setBusy(n); try { await onAdd(n, u, qn); setAdded(a => [n, ...a]) } finally { setBusy('') } };
  return <div className="addsheet"><div className="sh-top plain"><CloseBtn /><h2>{title}</h2></div>
    <div className="in"><p className="note">{intro}</p>
      <label className="search big"><Icon n="search" /><input type="search" autoFocus placeholder="Type a name: rice, onion, milk…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search ingredients" /></label>
      {t && !exact && <div className="custom-add"><p><b>Add “{q.trim()}”</b> (not in your recipes yet)</p>
        <div className="custom-row"><label className="pq"><input type="number" min="0" step="any" inputMode="decimal" placeholder="Amount" value={custom.qty} onChange={e => setCustom({ ...custom, qty: e.target.value })} aria-label="Amount" /></label>
          <select value={custom.unit} onChange={e => setCustom({ ...custom, unit: e.target.value as PantryRow['unit'] })} aria-label="Unit">{UNITS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <button className="btn p" disabled={!!busy || !(+custom.qty > 0)} onClick={() => add(t, custom.unit, +custom.qty).then(() => { libraryAdd(q.trim(), custom.unit); setQ(''); setCustom({ qty: '', unit: custom.unit }) })}><Icon n="plus" />Add</button></div>
        <p className="note">It also goes into the shared product library. We'll look up its photo and health details online and let you know in Notifications.</p></div>}
      {!!prods.length && <><h3 className="addh">Brands and packs</h3><ul className="addlist">{prods.map(p => { const h = p.health != null ? { ...productHealth(p.nutriscore, p.nova, p.ingredient || p.name), score: p.health } : productHealth(p.nutriscore, p.nova, p.ingredient || p.name);
        return <li key={p.id}><ProductPic p={p} /><span className="nm">{p.brand ? <b className="brand">{p.brand}</b> : null}{p.name}<small>{p.pack_qty ? packLabel(p.pack_qty, (p.pack_unit || 'g') as any) : ''}{p.status === 'enriching' ? ' · Getting details…' : ''}</small>{p.status !== 'enriching' && <HealthMeter h={h} size="sm" />}</span>
          <button className="btn p" disabled={busy === (p.ingredient || p.name.toLowerCase())} onClick={() => addProduct(p)} aria-label={'Add ' + [p.brand, p.name].filter(Boolean).join(' ')}><Icon n="plus" />Add</button></li> })}</ul>
        {prods.some(p => p.image_credit) && <p className="credit">Product photos: Open Food Facts contributors, CC BY-SA</p>}<h3 className="addh">Ingredients</h3></>}
      {!t && <div className="filters" role="group" aria-label="Show only">{[['all', 'All'], ...CATEGORIES].map(([k, l]) => <button key={k} aria-pressed={cat === k} onClick={() => setCat(k)}>{l}</button>)}</div>}
      <ul className="addlist">{shown.map(x => { const def = packSize(x.n, x.u); const has = already(x.n) || added.includes(x.n);
        return <li key={x.n + x.u}><Art svg={ingPic(x.n, fd)} /><span className="nm">{cap(x.n)}<small>{has ? 'Added' : 'Usual amount: ' + packLabel(def, x.u)}</small><HealthMeter h={ingredientHealth(x.n)} size="sm" /></span>
          <button className={'btn ' + (has ? 'g' : 'p')} disabled={busy === x.n} onClick={() => add(x.n, x.u, def)} aria-label={'Add ' + x.n}><Icon n={has ? 'check' : 'plus'} />{has ? 'Add more' : 'Add'}</button></li> })}</ul>
      {!shown.length && !t && <p className="note">No ingredients here yet.</p>}
      <p className="note">You can change any amount afterwards by tapping the item in the list.</p>
    </div></div>;
}

export interface Product { id: string; name: string; brand: string | null; ingredient: string | null; pack_qty: number | null; pack_unit: string | null; image_url: string | null; image_credit: string | null; nutriscore: string | null; nova: number | null; health: number | null; health_notes: string[]; status: string }
/** A product's photo on a soft white tile (falls back to the drawn ingredient picture while details are fetched). */
export function ProductPic({ p, big }: { p: Pick<Product, 'image_url' | 'name' | 'ingredient'>; big?: boolean }) {
  const { fd } = useApp(); const [bad, setBad] = useState(false);
  return <span className={'ppic' + (big ? ' big' : '')}>{p.image_url && !bad ? <img src={p.image_url} alt="" loading="lazy" onError={() => setBad(true)} /> : <Art svg={ingPic(p.ingredient || p.name, fd)} />}</span>;
}
/** Adds something new to the shared product library; its details are filled in the background. */
export async function libraryAdd(name: string, unit: string, brand: string | null = null) {
  const { data: u } = await supabase.auth.getUser(); if (!u?.user) return;
  await supabase.from('products').insert({ name: name.slice(0, 120), brand, ingredient: name.toLowerCase().slice(0, 60), pack_unit: ['g', 'ml', 'pc'].includes(unit) ? unit : 'g', status: 'enriching', source: 'user', created_by: u.user.id });
}

/** Optional: what this family pays (brands differ a lot: Akshayakalpa vs Nandini milk), so costs and the budget are closer to real. */
const PER: [string, number, 'g' | 'ml' | 'pc'][] = [['1 kg', 1000, 'g'], ['500 g', 500, 'g'], ['100 g', 100, 'g'], ['1 litre', 1000, 'ml'], ['500 ml', 500, 'ml'], ['1 piece', 1, 'pc'], ['12 pieces', 12, 'pc']];
function PriceBox({ name, unit }: { name: string; unit: string }) {
  const { fd, fid, uid } = useApp(); const qc = useQueryClient(); const toast = useToast();
  const now = fd.prices?.[name.toLowerCase()]; const mine = [...(fd.paid || [])].reverse().find(r => r.ingredient.toLowerCase() === name.toLowerCase());
  const defIdx = Math.max(0, PER.findIndex(x => x[2] === (now?.u || (unit === 'tsp' ? 'g' : unit)))); const [per, setPer] = useState(defIdx); const [price, setPrice] = useState(''); const [brand, setBrand] = useState(mine?.store || '');
  const shown = now ? (now.u === 'pc' ? `₹${Math.round(now.per)} a piece` : now.u === 'ml' ? `₹${Math.round(now.per * 1000)} a litre` : `₹${Math.round(now.per * 1000)} a kg`) : null;
  async function save() { const v = +price; if (!(v > 0)) return toast('Enter the price you pay'); const [, q, u] = PER[per];
    const { error } = await supabase.from('family_prices').insert({ family_id: fid, ingredient: name.toLowerCase(), qty: q, unit: u, price: v, store: brand.trim().slice(0, 60) || null, bought_on: new Date().toISOString().slice(0, 10), created_by: uid });
    if (error) return toast('Could not save the price: ' + error.message); setPrice(''); refresh(qc, fid); toast(`Saved: ₹${v} for ${PER[per][0]}${brand ? ' of ' + brand : ''}. Costs and the budget now use it.`) }
  return <div className="remind pricebox"><h3><Icon n="cart" />What you pay <small>(optional)</small></h3>
    <p>{mine ? <>Using <b>your price</b>{mine.store ? ` (${mine.store})` : ''}: {shown}.</> : shown ? <>Using a typical local price: <b>{shown}</b>. Add yours for a closer budget; brands can differ a lot.</> : 'Add the price you usually pay for a closer budget.'}</p>
    <div className="custom-row"><span className="rs">₹</span><label className="pq"><input type="number" min="0" step="any" inputMode="decimal" placeholder="Price" value={price} onChange={e => setPrice(e.target.value)} aria-label="Price in rupees" /></label>
      <span className="for">for</span><select value={per} onChange={e => setPer(+e.target.value)} aria-label="For how much">{PER.map(([l], i) => <option key={l} value={i}>{l}</option>)}</select></div>
    <div className="custom-row" style={{ marginTop: 8 }}><input className="brandin" placeholder="Brand (optional), e.g. Akshayakalpa" value={brand} onChange={e => setBrand(e.target.value)} aria-label="Brand" />
      <button className="btn p" onClick={save}>Save price</button></div></div>;
}
