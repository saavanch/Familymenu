import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CATEGORIES, category, pieceG } from '@family-menu/planner';
import { ingPic } from '../lib/pic';
import { useApp } from '../App';
import { supabase } from '../lib/supabase';
import type { FamilyData, PantryRow } from '../lib/data';
import { Art, Icon, useToast } from '../lib/ui';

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
const packLabel = (q: number, u: string) => u === 'g' ? (q >= 1000 ? q / 1000 + ' kg' : q + ' g') : u === 'ml' ? (q >= 1000 ? q / 1000 + ' l' : q + ' ml') : u === 'pc' ? q + ' pcs' : Math.round(q * G_PER_TSP) + ' g';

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
    const ex = fd.pantry.find(p => p.name.toLowerCase() === name && p.unit === u);
    const { error } = ex ? await supabase.from('pantry_items').update({ qty: Math.round((ex.qty + q) * 100) / 100, updated_by: uid }).eq('id', ex.id)
      : await supabase.from('pantry_items').insert({ family_id: fid, name, unit: u, qty: Math.round(q * 100) / 100, updated_by: uid });
    if (error) throw error;
  }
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
  const { fd, fid, uid } = useApp(); const toast = useToast(); const qc = useQueryClient();
  const [f, setF] = useState({ name: '', qty: '', unit: 'g' as PantryRow['unit'] }); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false);
  const names = useMemo(() => ingredientNames(fd), [fd]);
  const list = fd.pantry.filter(p => !q.trim() || p.name.includes(q.trim().toLowerCase()));
  const low = fd.pantry.filter(p => p.low_at > 0 && p.qty <= p.low_at);

  async function add(e: React.FormEvent) {
    e.preventDefault(); const n = f.name.trim().toLowerCase(); const v = +f.qty; if (!n || !(v >= 0)) return toast('Enter a name and an amount');
    setBusy(true); try { await addStock(fid, uid, fd, [{ n, u: f.unit, q: v }]); setF({ name: '', qty: '', unit: f.unit }); await refresh(qc, fid); toast('Added to the pantry') }
    catch (err) { toast((err as Error).message) } finally { setBusy(false) }
  }
  async function update(p: PantryRow, patch: Partial<PantryRow>) {
    qc.setQueryData(['family', fid], (raw: any) => raw ? { ...raw, pantry: raw.pantry.map((r: PantryRow) => r.id === p.id ? { ...r, ...patch } : r) } : raw);
    const { error } = await supabase.from('pantry_items').update({ ...patch, updated_by: uid }).eq('id', p.id); if (error) return toast(error.message); refresh(qc, fid);
  }
  async function remove(p: PantryRow) { const { error } = await supabase.from('pantry_items').delete().eq('id', p.id); if (error) return toast(error.message); refresh(qc, fid); toast('Removed ' + p.name) }

  const Row = ({ p }: { p: PantryRow }) => <div className={'row prow' + (p.low_at > 0 && p.qty <= p.low_at ? ' low' : '')}>
    <Art svg={ingPic(p.name, fd)} /><span className="nm">{cap(p.name)}<small>{p.low_at > 0 && p.qty <= p.low_at ? 'Running low' : 'Tap the amount to change it'}</small></span>
    <label className="pq"><input aria-label={'Amount of ' + p.name} type="number" min="0" step="any" inputMode="decimal" defaultValue={p.qty} key={p.qty}
      onBlur={e => { const v = +e.target.value; if (v >= 0 && v !== p.qty) update(p, { qty: v }) }} /><UnitSwitch name={p.name} unit={p.unit} onPick={u => { const g = pieceG(p.name)!;
        const qv = u === 'pc' ? Math.round(p.qty / g * 10) / 10 : Math.round(p.qty * g); update(p, { unit: u, qty: qv, low_at: p.low_at ? (u === 'pc' ? Math.round(p.low_at / g * 10) / 10 : Math.round(p.low_at * g)) : 0 }); savePref(fid, p.name, u, qc) }} /></label>
    <label className="pq lowq" title="Warn me when it drops to"><input aria-label={'Warn when ' + p.name + ' drops to'} type="number" min="0" step="any" inputMode="decimal" placeholder="Low at" defaultValue={p.low_at || ''} key={'l' + p.low_at}
      onBlur={e => { const v = +e.target.value || 0; if (v >= 0 && v !== p.low_at) update(p, { low_at: v }) }} /><Icon n="bell" /></label>
    <button className="ib" aria-label={'Remove ' + p.name} onClick={() => remove(p)}><Icon n="trash" /></button></div>;

  return <>
    <div className="ph"><div><h1>Pantry</h1><p>What you have at home. Cooking a day takes its ingredients out, and the shopping list only asks for what is missing.</p></div></div>
    <form className="card padd" onSubmit={add}>
      <div className="f"><label htmlFor="pnName">Item</label><input id="pnName" list="pn-names" placeholder="rice, toor dal, eggs…" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} maxLength={60} autoComplete="off" /></div>
      <datalist id="pn-names">{names.map(n => <option key={n} value={n} />)}</datalist>
      <div className="f"><label htmlFor="pnQty">Amount</label><input id="pnQty" type="number" min="0" step="any" inputMode="decimal" value={f.qty} onChange={e => setF({ ...f, qty: e.target.value })} /></div>
      <div className="f"><label htmlFor="pnUnit">Unit</label><select id="pnUnit" value={f.unit} onChange={e => setF({ ...f, unit: e.target.value as PantryRow['unit'] })}>{UNITS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <button className="btn p" disabled={busy}><Icon n="plus" />Add</button>
    </form>
    <IngredientPicker />
    {!!low.length && <div className="banner"><Icon n="bell" /><span>Running low: {low.map(p => p.name).join(', ')}</span></div>}
    {fd.pantry.length > 8 && <label className="search" style={{ marginBottom: 14 }}><Icon n="search" /><input type="search" placeholder="Find an item" value={q} onChange={e => setQ(e.target.value)} /></label>}
    <div className="cols">{CATEGORIES.map(([k, l], gi) => { const g = list.filter(p => category(p.name) === k); if (!g.length) return null;
      return <section key={k} className="grp" style={{ ['--i' as any]: gi }}><h2><span className="dot" />{l}<span className="n">{g.length}</span></h2>{g.map(p => <Row key={p.id} p={p} />)}</section> })}
      {!fd.pantry.length && <div className="empty">Nothing in the pantry yet. Add what you have, or tick items on the shopping list and put them in the pantry after you shop.</div>}</div>
  </>;
}

/** Search every ingredient from the recipes and add it with its usual pack size (editable). */
function IngredientPicker() {
  const { fd, fid, uid } = useApp(); const toast = useToast(); const qc = useQueryClient(); const [q, setQ] = useState(''); const [cat, setCat] = useState('all'); const [amt, setAmt] = useState<Record<string, string>>({});
  const list = useMemo(() => ingredientUnits(fd).map(x => { const w = prefUnit(fd, x.n); return pieceG(x.n) && (w === 'g' || w === 'pc') && (x.u === 'g' || x.u === 'pc') ? { ...x, u: w as PantryRow['unit'] } : x }), [fd]);
  const have = new Set(fd.pantry.map(p => p.name.toLowerCase() + '|' + p.unit));
  const shown = list.filter(x => (!q.trim() || x.n.includes(q.trim().toLowerCase())) && (cat === 'all' || category(x.n) === cat)).slice(0, q.trim() ? 60 : 24);
  async function add(n: string, u: PantryRow['unit']) {
    const typed = amt[n] != null && amt[n] !== '' ? +amt[n] : null;
    const q = typed == null ? packSize(n, u) : u === 'tsp' ? typed / G_PER_TSP : typed;   // spices are typed in grams, stored in teaspoons
    if (!(q > 0)) return toast('Enter an amount');
    try { await addStock(fid, uid, fd, [{ n, u, q }]); await qc.invalidateQueries({ queryKey: ['family', fid] }); setAmt({ ...amt, [n]: '' }); toast(`Added ${n} (${packLabel(q, u)})`) }
    catch (e) { toast((e as Error).message) }
  }
  return <section className="card picker"><h2>Add from your recipes</h2><p>Every ingredient your recipes use. Tap Add for the usual pack size, or type your own amount first.</p>
    <div className="pk-top"><label className="search"><Icon n="search" /><input type="search" placeholder="Search rice, toor dal, cardamom…" value={q} onChange={e => setQ(e.target.value)} /></label></div>
    <div className="filters" role="group" aria-label="Filter by aisle">{[['all', 'All'], ...CATEGORIES].map(([k, l]) => <button key={k} aria-pressed={cat === k} onClick={() => setCat(k)}>{l}</button>)}</div>
    <div className="pk-list">{shown.map(x => { const def = packSize(x.n, x.u); const unitLabel = x.u === 'tsp' ? 'g' : x.u === 'pc' ? 'pcs' : x.u; const inP = have.has(x.n + '|' + x.u);
      return <div key={x.n + x.u} className={'pk' + (inP ? ' in' : '')}><Art svg={ingPic(x.n, fd)} /><span className="nm">{cap(x.n)}{inP && <small>In pantry</small>}</span>
        <label className="pq"><input aria-label={'Amount of ' + x.n} type="number" min="0" step="any" inputMode="decimal" placeholder={String(x.u === 'tsp' ? Math.round(def * G_PER_TSP) : def)} value={amt[x.n] ?? ''} onChange={e => setAmt({ ...amt, [x.n]: e.target.value })} />{pieceG(x.n) && (x.u === 'g' || x.u === 'pc') ? <UnitSwitch name={x.n} unit={x.u} onPick={u => { setAmt({ ...amt, [x.n]: '' }); savePref(fid, x.n, u, qc) }} /> : <span>{unitLabel}</span>}</label>
        <button className="btn sm p" onClick={() => add(x.n, x.u)}><Icon n="plus" />Add</button></div> })}
      {!shown.length && <p className="note">No ingredient matches. Use the box above to add anything else.</p>}</div></section>;
}
