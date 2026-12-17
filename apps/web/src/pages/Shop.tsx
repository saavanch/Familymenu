import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { addDays, applyPantry, CATEGORIES, inUnit, pieceG, portions, qty, shopping, type ShopItem } from '@family-menu/planner';
import { useApp } from '../App';
import { useWeek, weekSkips } from '../lib/data';
import { Art, Icon, useToast } from '../lib/ui';
import { WeekNav, fmt } from './Week';
import { addStock, prefUnit, savePref, takeStock, UnitSwitch } from './Pantry';
import { ingPic } from '../lib/pic';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const HINT = 'familymenu.swipehint';

/** Shopping list. Swipe right (or tick several and press Move) when bought: it goes into the pantry.
    Swipe left when it isn't needed: it leaves this week's list for the whole family (Undo, or bring it back from Removed). */
export function ShopView() {
  const { fd, ws, fid, uid } = useApp(); const w = useWeek(fd, ws)!; const toast = useToast(); const qc = useQueryClient();
  const [sel, setSel] = useState<Set<string>>(new Set()); const [gone, setGone] = useState<Set<string>>(new Set()); const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem(HINT) } catch { return true } });
  const rq = useQuery({ queryKey: ['shop_removed', fid, ws], queryFn: async () => { const { data, error } = await supabase.from('shop_removed').select('item_key').eq('family_id', fid).eq('week_start', ws); if (error) throw error; return (data || []).map(r => r.item_key as string) } });
  const removed = new Set(rq.data || []);
  const eq = useQuery({ queryKey: ['shop_edits', fid, ws], queryFn: async () => { const { data, error } = await supabase.from('shop_edits').select('item_key,qty').eq('family_id', fid).eq('week_start', ws); if (error) throw error; return Object.fromEntries((data || []).map(r => [r.item_key, +r.qty])) as Record<string, number> } });
  const edits = eq.data || {};
  const all0 = applyPantry(shopping(w.plan, fd.lib, fd.settings, weekSkips(fd, ws)), fd.pantry); const all = all0.filter(i => !removed.has(i.key)); const dropped = all0.filter(i => removed.has(i.key) && i.need > 1e-9);
  const stocked = all.filter(i => i.need <= 1e-9);
  const items: (ShopItem & { edited?: boolean })[] = all.filter(i => (edits[i.key] ?? i.need) > 1e-9 && !gone.has(i.key)).map(i => ({ ...i, q: edits[i.key] ?? i.need, edited: edits[i.key] != null }));
  const show = (i: ShopItem) => { const v = inUnit(i.n, i.q, i.u, prefUnit(fd, i.n)); return qty(v.q, v.u) };
  const stockOf = Object.fromEntries(all.map(i => [i.key, i.stock]));

  async function move(list: ShopItem[]) {
    if (!list.length) return; setBusy(true); setGone(g => new Set([...g, ...list.map(i => i.key)]));
    const add = list.map(i => ({ n: i.n, u: i.u, q: i.q }));
    try {
      await addStock(fid, uid, fd, add); await qc.invalidateQueries({ queryKey: ['family', fid] });
      setSel(new Set()); try { localStorage.setItem(HINT, '1') } catch { /* ignore */ } setHint(false);
      const what = list.length === 1 ? `${cap(list[0].n)} (${show(list[0])})` : `${list.length} items`;
      toast(`${what} moved to the pantry`, { label: 'Undo', run: async () => { await takeStock(fid, uid, add); await qc.invalidateQueries({ queryKey: ['family', fid] }); toast('Moved back to the list') } });
    } catch (e) { toast('Could not move to pantry: ' + (e as Error).message) }
    finally { setBusy(false); setGone(new Set()) }
  }
  async function setRemoved(list: ShopItem[], on: boolean) {
    const rows = list.map(i => ({ family_id: fid, week_start: ws, item_key: i.key }));
    const { error } = on ? await supabase.from('shop_removed').upsert(rows) : await supabase.from('shop_removed').delete().eq('family_id', fid).eq('week_start', ws).in('item_key', rows.map(r => r.item_key));
    await qc.invalidateQueries({ queryKey: ['shop_removed', fid, ws] }); if (error) throw error }
  async function remove(list: ShopItem[]) {
    if (!list.length) return; setGone(g => new Set([...g, ...list.map(i => i.key)]));
    try { await setRemoved(list, true); setSel(new Set());
      const what = list.length === 1 ? cap(list[0].n) : `${list.length} items`;
      toast(`${what} removed from this week's list`, { label: 'Undo', run: async () => { await setRemoved(list, false); toast('Back on the list') } });
    } catch (e) { toast('Could not remove: ' + (e as Error).message) } finally { setGone(new Set()) }
  }
  async function setAmount(i: ShopItem, q: number | null) {
    qc.setQueryData(['shop_edits', fid, ws], (o: Record<string, number> = {}) => { const n = { ...o }; if (q == null) delete n[i.key]; else n[i.key] = q; return n });
    const { error } = q == null ? await supabase.from('shop_edits').delete().eq('family_id', fid).eq('week_start', ws).eq('item_key', i.key)
      : await supabase.from('shop_edits').upsert({ family_id: fid, week_start: ws, item_key: i.key, qty: Math.round(q * 100) / 100, updated_at: new Date().toISOString() });
    if (error) return toast('Could not save: ' + error.message); await qc.invalidateQueries({ queryKey: ['shop_edits', fid, ws] }) }
  function setUnit(i: ShopItem, u: 'g' | 'pc') { savePref(fid, i.n, u, qc) }
  const toggle = (k: string) => setSel(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n });

  async function copy() {
    const txt = `Shopping, week of ${fmt(ws, { day: 'numeric', month: 'short' })}\n` + CATEGORIES.map(([k, l]) => { const g = items.filter(i => i.cat === k); return g.length ? `\n${l}\n` + g.map(i => `- ${i.n}: ${show(i)}`).join('\n') : '' }).join('\n');
    try { await navigator.clipboard.writeText(txt.trim()); toast('Shopping list copied') } catch { toast('Copy did not work on this device') }
  }
  const selected = items.filter(i => sel.has(i.key));
  return <>
    <WeekNav />
    <div className="ph"><div><h1>Shopping list</h1><p>{fmt(ws, { day: 'numeric', month: 'short' })} to {fmt(addDays(ws, 5), { day: 'numeric', month: 'short' })} · for {+portions(fd.settings).toFixed(2)} adult portions · only what is not already in your pantry</p></div>
      <div className="acts"><button className="btn" onClick={copy}><Icon n="copy" />Copy list</button></div></div>
    {hint && !!items.length && <div className="swipehint"><span className="sh-demo"><span className="sh-chip">Onion</span><Icon n="right" /><Icon n="box" /></span>
      <span><b>Bought something?</b> Swipe right to put it in the pantry. Don't need it? Swipe left to remove it. Or tick a few and use the buttons below.</span>
      <button className="ib" aria-label="Got it" onClick={() => { setHint(false); try { localStorage.setItem(HINT, '1') } catch { /* ignore */ } }}><Icon n="x" /></button></div>}
    <div className="cols">
      {CATEGORIES.map(([k, l], gi) => { const g = items.filter(i => i.cat === k).sort((a, b) => a.n.localeCompare(b.n)); if (!g.length) return null;
        return <section key={k} className="grp" style={{ ['--i' as any]: gi }}><h2><span className="dot" />{l}<span className="n">{g.length}</span></h2>
          {g.map(i => <SwipeRow key={i.key} i={i} fd={fd} stock={stockOf[i.key]} selected={sel.has(i.key)} onToggle={() => toggle(i.key)} onSwipe={() => move([i])} onDelete={() => remove([i])} shown={show(i)} unit={inUnit(i.n, i.q, i.u, prefUnit(fd, i.n)).u} onAmount={q => setAmount(i, q)} onUnit={u => setUnit(i, u)} />)}</section> })}
      {!items.length && <div className="empty">Everything for this week is in your pantry.</div>}
      {!!stocked.length && <section className="grp" style={{ ['--k' as any]: 'var(--pri)' }}><h2><span className="dot" />In the pantry<span className="n">{stocked.length}</span></h2>
        {stocked.map(i => <div key={i.key} className="row done"><Art svg={ingPic(i.n, fd)} /><span className="nm">{cap(i.n)}<small>Enough at home</small></span><span className="q">{show(i)}</span></div>)}</section>}
      {!!dropped.length && <section className="grp" style={{ ['--k' as any]: 'var(--muted, #888)' }}><h2><span className="dot" />Removed<span className="n">{dropped.length}</span></h2>
        {dropped.map(i => <div key={i.key} className="row done"><Art svg={ingPic(i.n, fd)} /><span className="nm">{cap(i.n)}<small>Not needed this week</small></span>
          <button className="btn g sm" onClick={() => setRemoved([i], false).then(() => toast(cap(i.n) + ' is back on the list'))}>Put back</button></div>)}</section>}
    </div>
    {!!selected.length && <div className="selbar" role="region" aria-label="Selected items"><span><b>{selected.length}</b> selected</span>
      <button className="btn g" onClick={() => setSel(new Set())}>Clear</button>
      <button className="btn g" onClick={() => remove(selected)}><Icon n="trash" />Remove</button>
      <button className="btn p" disabled={busy} onClick={() => move(selected)}><Icon n="box" />Move to pantry</button></div>}
  </>;
}

function SwipeRow({ i, fd, stock, selected, onToggle, onSwipe, onDelete, shown, unit, onAmount, onUnit }: { i: ShopItem & { edited?: boolean }; fd: any; stock: number; selected: boolean; onToggle: () => void; onSwipe: () => void; onDelete: () => void;
  shown: string; unit: string; onAmount: (q: number | null) => void; onUnit: (u: 'g' | 'pc') => void }) {
  const [edit, setEdit] = useState(false); const g = pieceG(i.n);
  const toBase = (v: number) => unit === i.u || !g ? v : unit === 'pc' ? v * g : v / g;          // typed in the shown unit, saved in the list's unit
  const cur = unit === i.u || !g ? i.q : unit === 'pc' ? i.q / g : i.q * g;
  const ref = useRef<HTMLDivElement>(null); const st = useRef<{ x: number; y: number; dx: number; on: boolean; lock: '' | 'x' | 'y' } | null>(null); const [dx, setDx] = useState(0); const [out, setOut] = useState(false);
  const W = () => ref.current?.offsetWidth || 300;
  const down = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; st.current = { x: e.clientX, y: e.clientY, dx: 0, on: true, lock: '' } };
  const moveP = (e: React.PointerEvent) => { const s = st.current; if (!s?.on) return; const mx = e.clientX - s.x, my = e.clientY - s.y;
    if (!s.lock) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; s.lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (s.lock === 'x') ref.current?.setPointerCapture(e.pointerId) }
    if (s.lock !== 'x') return; s.dx = mx; setDx(s.dx) };
  const up = () => { const s = st.current; st.current = null; if (!s || s.lock !== 'x') return;
    if (s.dx > W() * .35) { setOut(true); setDx(W()); setTimeout(onSwipe, 220) } else if (s.dx < -W() * .35) { setOut(true); setDx(-W()); setTimeout(onDelete, 220) } else setDx(0) };
  const p = Math.min(1, Math.abs(dx) / (W() * .35)); const left = dx < 0;
  return <div className={'swipe' + (out ? ' out' : '') + (left ? ' left' : '')} style={{ ['--p' as any]: p }}>
    {left ? <div className="swipe-bg del" aria-hidden="true"><span>{p >= 1 ? 'Release to remove' : 'Remove from list'}</span><Icon n="trash" /></div>
      : <div className="swipe-bg" aria-hidden="true"><Icon n="box" /><span>{p >= 1 ? 'Release to move to pantry' : 'Move to pantry'}</span></div>}
    <div ref={ref} className={'row' + (selected ? ' sel' : '')} style={{ transform: `translateX(${dx}px)`, transition: st.current?.on ? 'none' : undefined, touchAction: 'pan-y' }}
      onPointerDown={down} onPointerMove={moveP} onPointerUp={up} onPointerCancel={up}>
      <button className="cb" onClick={onToggle} aria-label={(selected ? 'Unselect ' : 'Select ') + i.n} aria-pressed={selected}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>
      <Art svg={ingPic(i.n, fd)} /><span className="nm">{cap(i.n)}{!!i.from.length && <small>{i.from.slice(0, 3).join(', ')}{i.from.length > 3 ? ' and more' : ''}</small>}</span>
      {edit ? <span className="q qedit"><label className="pq"><input autoFocus aria-label={'Amount of ' + i.n + ' to buy'} type="number" min="0" step="any" inputMode="decimal" defaultValue={unit === 'pc' ? Math.ceil(cur) : Math.round(cur)}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEdit(false) }}
          onBlur={e => { const v = +e.target.value; setEdit(false); if (e.target.value !== '' && v >= 0) onAmount(toBase(v)) }} /><UnitSwitch name={i.n} unit={unit} onPick={onUnit} /></label>
          {i.edited && <button type="button" className="lnk" onMouseDown={e => e.preventDefault()} onClick={() => { setEdit(false); onAmount(null) }}>Use the plan's amount</button>}</span>
        : <button type="button" className="q qbtn" onClick={() => setEdit(true)} aria-label={'Change amount of ' + i.n + ', now ' + shown}>{shown}{i.edited ? <small>changed</small> : stock > 0 ? <small>{qty(stock, i.u)} in pantry</small> : <small className="tap">tap to change</small>}</button>}
      <button className="ib mv" aria-label={'Move ' + i.n + ' to pantry'} onClick={() => { setOut(true); setDx(W()); setTimeout(onSwipe, 220) }}><Icon n="box" /></button>
    </div></div>;
}
