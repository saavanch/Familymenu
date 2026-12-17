import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CATEGORIES, category } from '@family-menu/planner';
import { ingArt } from '@family-menu/art';
import { useApp } from '../App';
import { supabase } from '../lib/supabase';
import type { FamilyData, PantryRow } from '../lib/data';
import { Art, Icon, useToast } from '../lib/ui';

const UNITS: [PantryRow['unit'], string][] = [['g', 'g'], ['ml', 'ml'], ['pc', 'pcs'], ['tsp', 'tsp']];
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const refresh = (qc: ReturnType<typeof useQueryClient>, fid: string) => qc.invalidateQueries({ queryKey: ['family', fid] });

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
    const { error } = await supabase.from('pantry_items').update({ ...patch, updated_by: uid }).eq('id', p.id); if (error) return toast(error.message); refresh(qc, fid);
  }
  async function remove(p: PantryRow) { const { error } = await supabase.from('pantry_items').delete().eq('id', p.id); if (error) return toast(error.message); refresh(qc, fid); toast('Removed ' + p.name) }

  const Row = ({ p }: { p: PantryRow }) => <div className={'row prow' + (p.low_at > 0 && p.qty <= p.low_at ? ' low' : '')}>
    <Art svg={ingArt(p.name, 'ia')} /><span className="nm">{cap(p.name)}<small>{p.low_at > 0 && p.qty <= p.low_at ? 'Running low' : 'Tap the amount to change it'}</small></span>
    <label className="pq"><input aria-label={'Amount of ' + p.name} type="number" min="0" step="any" inputMode="decimal" defaultValue={p.qty} key={p.qty}
      onBlur={e => { const v = +e.target.value; if (v >= 0 && v !== p.qty) update(p, { qty: v }) }} /><span>{p.unit === 'pc' ? 'pcs' : p.unit}</span></label>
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
    {!!low.length && <div className="banner"><Icon n="bell" /><span>Running low: {low.map(p => p.name).join(', ')}</span></div>}
    {fd.pantry.length > 8 && <label className="search" style={{ marginBottom: 14 }}><Icon n="search" /><input type="search" placeholder="Find an item" value={q} onChange={e => setQ(e.target.value)} /></label>}
    <div className="cols">{CATEGORIES.map(([k, l], gi) => { const g = list.filter(p => category(p.name) === k); if (!g.length) return null;
      return <section key={k} className="grp" style={{ ['--i' as any]: gi }}><h2><span className="dot" />{l}<span className="n">{g.length}</span></h2>{g.map(p => <Row key={p.id} p={p} />)}</section> })}
      {!fd.pantry.length && <div className="empty">Nothing in the pantry yet. Add what you have, or tick items on the shopping list and put them in the pantry after you shop.</div>}</div>
  </>;
}
