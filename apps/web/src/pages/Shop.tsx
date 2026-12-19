import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { addDays, applyPantry, buyAmount, category, CATEGORIES, inUnit, lineCost, pieceG, portions, qty, shopping, type ShopItem } from '@family-menu/planner';
import { useApp } from '../App';
import { useWeek, weekSkips } from '../lib/data';
import { Art, CloseBtn, Icon, useSheet, useToast } from '../lib/ui';
import { WeekNav, fmt } from './Week';
import { rupees, StoreLinks } from '../lib/extras';
import { addStock, AddItemsSheet, prefUnit, savePref, takeStock } from './Pantry';
import { ingPic } from '../lib/pic';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const HINT = 'familymenu.swipehint';

/** Shopping list. Swipe right (or tick several and press Move) when bought: it goes into the pantry.
    Swipe left when it isn't needed: it leaves this week's list for the whole family (Undo, or bring it back from Removed). */
export function ShopView() {
  const { fd, ws, fid, uid } = useApp(); const { open } = useSheet(); const w = useWeek(fd, ws)!; const toast = useToast(); const qc = useQueryClient();
  const [sel, setSel] = useState<Set<string>>(new Set()); const [gone, setGone] = useState<Set<string>>(new Set()); const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem(HINT) } catch { return true } });
  const rq = useQuery({ queryKey: ['shop_removed', fid, ws], queryFn: async () => { const { data, error } = await supabase.from('shop_removed').select('item_key').eq('family_id', fid).eq('week_start', ws); if (error) throw error; return (data || []).map(r => r.item_key as string) } });
  const removed = new Set(rq.data || []);
  const eq = useQuery({ queryKey: ['shop_edits', fid, ws], queryFn: async () => { const { data, error } = await supabase.from('shop_edits').select('item_key,qty').eq('family_id', fid).eq('week_start', ws); if (error) throw error; return Object.fromEntries((data || []).map(r => [r.item_key, +r.qty])) as Record<string, number> } });
  const edits = eq.data || {};
  // things the family added by hand this week
  const xq = useQuery({ queryKey: ['shop_extra', fid, ws], queryFn: async () => { const { data, error } = await supabase.from('shop_extra').select('id,name,qty,unit').eq('family_id', fid).eq('week_start', ws).order('created_at'); if (error) throw error; return data || [] } });
  const extras: (ShopItem & { extra?: string })[] = (xq.data || []).map((r: any) => ({ key: 'x:' + r.id, extra: r.id, n: r.name, u: r.unit, q: +r.qty, cat: category(r.name), from: [] }));
  const all0 = applyPantry(shopping(w.plan, fd.lib, fd.settings, weekSkips(fd, ws)), fd.pantry); const all = all0.filter(i => !removed.has(i.key));
  // each line shows what to buy (a usual pack, or loose produce rounded up), with what the recipes need underneath
  const items: (ShopItem & { edited?: boolean; extra?: string; need?: number; pack?: string })[] = [...all.filter(i => (edits[i.key] ?? i.need) > 1e-9 && !gone.has(i.key)).map(i => { const b = buyAmount(i.n, i.need, i.u, i.cat); const ed = edits[i.key] != null; const u = ed ? i.u : b.u; const k = u === i.u ? 1 : u === 'ml' ? (i.u === 'tbsp' ? 15 : 5) : (i.u === 'tbsp' ? 7.5 : 2.5);
    return { ...i, u, q: ed ? edits[i.key] : b.q, need: i.need * k, edited: ed, pack: !b.loose && b.packs ? (b.packs > 1 ? `${b.packs} × ${qty(b.pack!, u)}` : 'pack') : '' } }), ...extras.filter(i => !gone.has(i.key))];
  const listCost = items.reduce((a, i) => a + (lineCost(i.n, i.q, i.u, fd.prices || {}) || 0), 0);
  const show = (i: ShopItem) => { const v = inUnit(i.n, i.q, i.u, prefUnit(fd, i.n)); return qty(v.q, v.u) };
  const stockOf = Object.fromEntries(all.map(i => [i.key, i.stock]));

  async function move(list: ShopItem[]) {
    if (!list.length) return; setBusy(true); setGone(g => new Set([...g, ...list.map(i => i.key)]));
    const add = list.map(i => ({ n: i.n, u: i.u, q: i.q }));
    try {
      await addStock(fid, uid, fd, add); await dropExtras(list);
      // a changed amount must not keep the line on the list once it's in the pantry
      const ek = list.filter(i => edits[i.key] != null).map(i => i.key); if (ek.length) { await supabase.from('shop_edits').delete().eq('family_id', fid).eq('week_start', ws).in('item_key', ek); qc.setQueryData(['shop_edits', fid, ws], (o: Record<string, number> = {}) => { const n = { ...o }; ek.forEach(k => delete n[k]); return n }) }
      await qc.invalidateQueries({ queryKey: ['family', fid] });
      setSel(new Set()); try { localStorage.setItem(HINT, '1') } catch { /* ignore */ } setHint(false);
      const what = list.length === 1 ? `${cap(list[0].n)} (${show(list[0])})` : `${list.length} items`;
      toast(`${what} moved to the pantry`, { label: 'Undo', run: async () => { await takeStock(fid, uid, add); await putExtras(list); await qc.invalidateQueries({ queryKey: ['family', fid] }); toast('Moved back to the list') } });
    } catch (e) { toast('Could not move to pantry: ' + (e as Error).message) }
    finally { setBusy(false); setGone(new Set()) }
  }
  const isX = (i: any) => !!i.extra;
  async function dropExtras(list: any[]) { const ids = list.filter(isX).map(i => i.extra); if (ids.length) await supabase.from('shop_extra').delete().in('id', ids); await qc.invalidateQueries({ queryKey: ['shop_extra', fid, ws] }) }
  async function putExtras(list: any[]) { const rows = list.filter(isX).map(i => ({ id: i.extra, family_id: fid, week_start: ws, name: i.n, qty: i.q, unit: i.u })); if (rows.length) await supabase.from('shop_extra').upsert(rows); await qc.invalidateQueries({ queryKey: ['shop_extra', fid, ws] }) }
  async function setRemoved(list: ShopItem[], on: boolean) {
    if (on) await dropExtras(list); else await putExtras(list); list = list.filter(i => !isX(i)); if (!list.length) return;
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
  async function setAmount(i: ShopItem & { extra?: string }, q: number | null) {
    if (i.extra) { if (q == null) return; await supabase.from('shop_extra').update({ qty: Math.round(q * 100) / 100 }).eq('id', i.extra); return qc.invalidateQueries({ queryKey: ['shop_extra', fid, ws] }) }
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
    <div className="ph"><div><h1>Shopping list</h1><p>{fmt(ws, { day: 'numeric', month: 'short' })} to {fmt(addDays(ws, 5), { day: 'numeric', month: 'short' })} · for {+portions(fd.settings).toFixed(2)} adult portions · only what is not already in your pantry</p>
      {listCost > 0 && <p className="listcost"><Icon n="cart" />About <b>{rupees(listCost)}</b> for this list{+fd.settingsRow?.budget_week > 0 && <> · weekly budget {rupees(+fd.settingsRow.budget_week)}</>}</p>}</div>
      <div className="acts"><button className="btn p" onClick={e => open(<AddItemsSheet title="Add to the shopping list" intro="Anything extra to buy this week. Search, then tap Add. Add as many as you like." already={n => items.some(i => i.n.toLowerCase() === n)}
        onAdd={async (n, u, q) => { const { error } = await supabase.from('shop_extra').insert({ family_id: fid, week_start: ws, name: n, qty: q, unit: u }); if (error) { toast('Could not add: ' + error.message); throw error } await qc.invalidateQueries({ queryKey: ['shop_extra', fid, ws] }); toast(cap(n) + ' added to the list') }} />, e.currentTarget)}><Icon n="plus" />Add item</button>
        <button className="btn" onClick={copy}><Icon n="copy" />Copy list</button></div></div>
    {hint && !!items.length && <div className="swipehint"><span className="sh-demo"><span className="sh-chip">Onion</span><Icon n="right" /><Icon n="box" /></span>
      <span><b>Bought something?</b> Tap an item to change it. Swipe right when bought, left if not needed. Or tick a few and use the buttons below.</span>
      <button className="ib" aria-label="Got it" onClick={() => { setHint(false); try { localStorage.setItem(HINT, '1') } catch { /* ignore */ } }}><Icon n="x" /></button></div>}
    <div className="cols">
      {CATEGORIES.map(([k, l], gi) => { const g = items.filter(i => i.cat === k).sort((a, b) => a.n.localeCompare(b.n)); if (!g.length) return null;
        return <section key={k} className="grp" style={{ ['--i' as any]: gi }}><h2><span className="dot" />{l}<span className="n">{g.length}</span></h2>
          {g.map(i => <SwipeRow key={i.key} i={i} fd={fd} selected={sel.has(i.key)} onToggle={() => toggle(i.key)} onSwipe={() => move([i])} onDelete={() => remove([i])} shown={show(i)} onOpen={el => open(<ItemSheet i={i} fd={fd} stock={stockOf[i.key]} unit={inUnit(i.n, i.q, i.u, prefUnit(fd, i.n)).u} onAmount={q => setAmount(i, q)} onUnit={u => setUnit(i, u)} onMove={() => move([i])} onRemove={() => remove([i])} />, el)} />)}</section> })}
      {!items.length && <div className="empty">Nothing to buy. Everything for this week is in your pantry. Use Add item for anything extra.</div>}
    </div>
    {!!selected.length && <div className="selbar" role="region" aria-label="Selected items"><span><b>{selected.length}</b> selected</span>
      <button className="btn g" onClick={() => setSel(new Set())}>Clear</button>
      <button className="btn g" onClick={() => remove(selected)}><Icon n="trash" />Remove</button>
      <button className="btn p" disabled={busy} onClick={() => move(selected)}><Icon n="box" />Move to pantry</button></div>}
  </>;
}

function SwipeRow({ i, fd, selected, onToggle, onSwipe, onDelete, onOpen, shown }: { i: ShopItem & { edited?: boolean; need?: number; pack?: string }; fd: any; selected: boolean; onToggle: () => void; onSwipe: () => void; onDelete: () => void; onOpen: (el: Element) => void; shown: string }) {
  const ref = useRef<HTMLDivElement>(null); const st = useRef<{ x: number; y: number; dx: number; on: boolean; lock: '' | 'x' | 'y' } | null>(null); const [dx, setDx] = useState(0); const [out, setOut] = useState(false);
  const W = () => ref.current?.offsetWidth || 300;
  const down = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest('.cb')) return; st.current = { x: e.clientX, y: e.clientY, dx: 0, on: true, lock: '' } };
  const moveP = (e: React.PointerEvent) => { const s = st.current; if (!s?.on) return; const mx = e.clientX - s.x, my = e.clientY - s.y;
    if (!s.lock) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; s.lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (s.lock === 'x') ref.current?.setPointerCapture(e.pointerId) }
    if (s.lock !== 'x') return; s.dx = mx; setDx(s.dx) };
  const up = (e: React.PointerEvent) => { const s = st.current; st.current = null; if (!s) return;
    if (s.lock !== 'x') { if (!s.lock && !(e.target as HTMLElement).closest('.cb')) onOpen(ref.current!); return }   // a plain tap opens the item
    if (s.dx > W() * .35) { setOut(true); setDx(W()); setTimeout(onSwipe, 220) } else if (s.dx < -W() * .35) { setOut(true); setDx(-W()); setTimeout(onDelete, 220) } else setDx(0) };
  const p = Math.min(1, Math.abs(dx) / (W() * .35)); const left = dx < 0;
  return <div className={'swipe' + (out ? ' out' : '') + (left ? ' left' : '')} style={{ ['--p' as any]: p }}>
    {left ? <div className="swipe-bg del" aria-hidden="true"><span>{p >= 1 ? 'Release to remove' : 'Remove from list'}</span><Icon n="trash" /></div>
      : <div className="swipe-bg" aria-hidden="true"><Icon n="box" /><span>{p >= 1 ? 'Release to move to pantry' : 'Move to pantry'}</span></div>}
    <div ref={ref} className={'row srow' + (selected ? ' sel' : '')} style={{ transform: `translateX(${dx}px)`, transition: st.current?.on ? 'none' : undefined, touchAction: 'pan-y' }}
      onPointerDown={down} onPointerMove={moveP} onPointerUp={up} onPointerCancel={() => { st.current = null; setDx(0) }}
      role="button" tabIndex={0} aria-label={`${cap(i.n)}, ${shown}. Open to change`} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(ref.current!) } }}>
      <button className="cb" onClick={e => { e.stopPropagation(); onToggle() }} aria-label={(selected ? 'Unselect ' : 'Select ') + i.n} aria-pressed={selected}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>
      <Art svg={ingPic(i.n, fd)} /><span className="nm">{cap(i.n)}</span>
      <span className="q"><span className="qb">{shown}{i.edited && <i className="edot" title="Changed by you" />}</span>{i.need != null && !i.edited && Math.abs(i.need - i.q) > 1e-6 && <small>{i.pack && i.pack !== 'pack' ? i.pack + ' · ' : ''}need {(() => { const v = inUnit(i.n, i.need!, i.u, prefUnit(fd, i.n)); return qty(v.q, v.u) })()}</small>}</span>
    </div></div>;
}

/** Everything about one item in a big, clear panel: amount, unit, where it is used, and what to do with it. */
function ItemSheet({ i, fd, stock, unit, onAmount, onUnit, onMove, onRemove }: { i: ShopItem & { edited?: boolean }; fd: any; stock: number; unit: string;
  onAmount: (q: number | null) => void; onUnit: (u: 'g' | 'pc') => void; onMove: () => void; onRemove: () => void }) {
  const { close } = useSheet(); const g = pieceG(i.n); const [u, setU] = useState(unit);
  const price = lineCost(i.n, i.q, i.u, fd.prices || {}); const paid = [...(fd.paid || [])].reverse().find((r: any) => String(r.ingredient).toLowerCase() === i.n.toLowerCase());
  const conv = (q: number, from: string, to: string) => from === to || !g ? q : to === 'pc' ? q / g : q * g;
  const round = (v: number, un: string) => un === 'pc' ? Math.max(0, Math.ceil(v - 1e-9)) : un === 'g' || un === 'ml' ? Math.round(v / 5) * 5 : Math.round(v * 4) / 4;
  const [v, setV] = useState(() => String(round(conv(i.q, i.u, unit), unit)));
  const step = u === 'pc' ? 1 : u === 'g' || u === 'ml' ? (+v >= 1000 ? 100 : 50) : 1;
  const lab = u === 'pc' ? 'pieces' : u === 'g' ? 'grams' : u === 'ml' ? 'ml' : u;
  const pick = (nu: 'g' | 'pc') => { if (nu === u) return; setV(String(round(conv(+v || 0, u, nu), nu))); setU(nu); onUnit(nu) };
  const save = () => { const n = +v; if (!(n >= 0)) return; onAmount(conv(n, u, i.u)); close() };
  return <div className="itemsheet"><div className="sh-top plain"><CloseBtn /><Art svg={ingPic(i.n, fd)} /><h2>{cap(i.n)}</h2></div>
    <div className="in">
      <label className="bigq-label" htmlFor="bigq">How much to buy</label>{(i as any).need != null && <p className="note needline">This week's recipes need {qty((i as any).need, i.u)}{(i as any).pack ? '; the amount below is the usual pack' : ''}.</p>}
      <div className="bigq"><button type="button" className="stepb" aria-label="Less" onClick={() => setV(String(Math.max(0, round((+v || 0) - step, u))))}>−</button>
        <input id="bigq" type="number" inputMode="decimal" min="0" step="any" value={v} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} />
        <button type="button" className="stepb" aria-label="More" onClick={() => setV(String(round((+v || 0) + step, u)))}>+</button></div>
      <div className="bigunit">{g && (u === 'g' || u === 'pc') ? <div className="seg big" role="group" aria-label="Unit">{(['pc', 'g'] as const).map(k => <button key={k} aria-pressed={u === k} onClick={() => pick(k)}>{k === 'pc' ? 'Pieces' : 'Grams'}</button>)}</div> : <span className="unitname">{lab}</span>}
        {g && <small>One piece is about {g} g</small>}</div>
      <div className="sh-acts col"><button className="btn p big" onClick={save}>Save amount</button>
        {i.edited && <button className="btn" onClick={() => { onAmount(null); close() }}>Use the plan's amount</button>}</div>
      {(stock > 0 || !!i.from.length) && <div className="iteminfo">{stock > 0 && <p><b>Already at home:</b> {qty(stock, i.u)}, so the list asks only for the rest.</p>}
        {!!i.from.length && <p><b>Used in:</b> {i.from.join(', ')}</p>}</div>}
      {price != null && price > 0 && <div className="bigprice"><b>{rupees(price)}</b><span>about, for {qty(i.q, i.u)}{paid ? ` · from your ${paid.store || 'last'} bill (${new Date(paid.bought_on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})` : ' · typical local price'}</span></div>}
      <StoreLinks q={i.n} />
      <div className="sh-acts"><button className="btn" onClick={() => { close(); onMove() }}><Icon n="box" />Bought it: move to pantry</button>
        <button className="btn g" onClick={() => { close(); onRemove() }}><Icon n="trash" />Not needed this week</button></div>
    </div></div>;
}
