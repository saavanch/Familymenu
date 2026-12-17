import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { addDays, applyPantry, CATEGORIES, portions, qty, shopping, type ShopItem } from '@family-menu/planner';
import { useApp } from '../App';
import { useWeek, weekSkips } from '../lib/data';
import { Art, Icon, useToast } from '../lib/ui';
import { WeekNav, fmt } from './Week';
import { addStock, takeStock } from './Pantry';
import { ingPic } from '../lib/pic';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const HINT = 'familymenu.swipehint';

/** Shopping list. Swipe an item right (or tick several and press Move) when bought: it goes into the pantry. */
export function ShopView() {
  const { fd, ws, fid, uid } = useApp(); const w = useWeek(fd, ws)!; const toast = useToast(); const qc = useQueryClient();
  const [sel, setSel] = useState<Set<string>>(new Set()); const [gone, setGone] = useState<Set<string>>(new Set()); const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem(HINT) } catch { return true } });
  const all = applyPantry(shopping(w.plan, fd.lib, fd.settings, weekSkips(fd, ws)), fd.pantry);
  const stocked = all.filter(i => i.need <= 1e-9);
  const items: ShopItem[] = all.filter(i => i.need > 1e-9 && !gone.has(i.key)).map(i => ({ ...i, q: i.need }));
  const stockOf = Object.fromEntries(all.map(i => [i.key, i.stock]));

  async function move(list: ShopItem[]) {
    if (!list.length) return; setBusy(true); setGone(g => new Set([...g, ...list.map(i => i.key)]));
    const add = list.map(i => ({ n: i.n, u: i.u, q: i.q }));
    try {
      await addStock(fid, uid, fd, add); await qc.invalidateQueries({ queryKey: ['family', fid] });
      setSel(new Set()); try { localStorage.setItem(HINT, '1') } catch { /* ignore */ } setHint(false);
      const what = list.length === 1 ? `${cap(list[0].n)} (${qty(list[0].q, list[0].u)})` : `${list.length} items`;
      toast(`${what} moved to the pantry`, { label: 'Undo', run: async () => { await takeStock(fid, uid, add); await qc.invalidateQueries({ queryKey: ['family', fid] }); toast('Moved back to the list') } });
    } catch (e) { toast('Could not move to pantry: ' + (e as Error).message) }
    finally { setBusy(false); setGone(new Set()) }
  }
  const toggle = (k: string) => setSel(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n });

  async function copy() {
    const txt = `Shopping, week of ${fmt(ws, { day: 'numeric', month: 'short' })}\n` + CATEGORIES.map(([k, l]) => { const g = items.filter(i => i.cat === k); return g.length ? `\n${l}\n` + g.map(i => `- ${i.n}: ${qty(i.q, i.u)}`).join('\n') : '' }).join('\n');
    try { await navigator.clipboard.writeText(txt.trim()); toast('Shopping list copied') } catch { toast('Copy did not work on this device') }
  }
  const selected = items.filter(i => sel.has(i.key));
  return <>
    <WeekNav />
    <div className="ph"><div><h1>Shopping list</h1><p>{fmt(ws, { day: 'numeric', month: 'short' })} to {fmt(addDays(ws, 5), { day: 'numeric', month: 'short' })} · for {+portions(fd.settings).toFixed(2)} adult portions · only what is not already in your pantry</p></div>
      <div className="acts"><button className="btn" onClick={copy}><Icon n="copy" />Copy list</button></div></div>
    {hint && !!items.length && <div className="swipehint"><span className="sh-demo"><span className="sh-chip">Onion</span><Icon n="right" /><Icon n="box" /></span>
      <span><b>Bought something?</b> Swipe it right to put it in the pantry, or tick a few and press <b>Move to pantry</b>.</span>
      <button className="ib" aria-label="Got it" onClick={() => { setHint(false); try { localStorage.setItem(HINT, '1') } catch { /* ignore */ } }}><Icon n="x" /></button></div>}
    <div className="cols">
      {CATEGORIES.map(([k, l], gi) => { const g = items.filter(i => i.cat === k).sort((a, b) => a.n.localeCompare(b.n)); if (!g.length) return null;
        return <section key={k} className="grp" style={{ ['--i' as any]: gi }}><h2><span className="dot" />{l}<span className="n">{g.length}</span></h2>
          {g.map(i => <SwipeRow key={i.key} i={i} fd={fd} stock={stockOf[i.key]} selected={sel.has(i.key)} onToggle={() => toggle(i.key)} onSwipe={() => move([i])} />)}</section> })}
      {!items.length && <div className="empty">Everything for this week is in your pantry.</div>}
      {!!stocked.length && <section className="grp" style={{ ['--k' as any]: 'var(--pri)' }}><h2><span className="dot" />In the pantry<span className="n">{stocked.length}</span></h2>
        {stocked.map(i => <div key={i.key} className="row done"><Art svg={ingPic(i.n, fd)} /><span className="nm">{cap(i.n)}<small>Enough at home</small></span><span className="q">{qty(i.q, i.u)}</span></div>)}</section>}
    </div>
    {!!selected.length && <div className="selbar" role="region" aria-label="Selected items"><span><b>{selected.length}</b> selected</span>
      <button className="btn g" onClick={() => setSel(new Set())}>Clear</button>
      <button className="btn p" disabled={busy} onClick={() => move(selected)}><Icon n="box" />Move to pantry</button></div>}
  </>;
}

function SwipeRow({ i, fd, stock, selected, onToggle, onSwipe }: { i: ShopItem; fd: any; stock: number; selected: boolean; onToggle: () => void; onSwipe: () => void }) {
  const ref = useRef<HTMLDivElement>(null); const st = useRef<{ x: number; y: number; dx: number; on: boolean; lock: '' | 'x' | 'y' } | null>(null); const [dx, setDx] = useState(0); const [out, setOut] = useState(false);
  const W = () => ref.current?.offsetWidth || 300;
  const down = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; st.current = { x: e.clientX, y: e.clientY, dx: 0, on: true, lock: '' } };
  const moveP = (e: React.PointerEvent) => { const s = st.current; if (!s?.on) return; const mx = e.clientX - s.x, my = e.clientY - s.y;
    if (!s.lock) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; s.lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (s.lock === 'x') ref.current?.setPointerCapture(e.pointerId) }
    if (s.lock !== 'x') return; s.dx = Math.max(0, mx); setDx(s.dx) };
  const up = () => { const s = st.current; st.current = null; if (!s || s.lock !== 'x') return;
    if (s.dx > W() * .35) { setOut(true); setDx(W()); setTimeout(onSwipe, 220) } else setDx(0) };
  const p = Math.min(1, dx / (W() * .35));
  return <div className={'swipe' + (out ? ' out' : '')} style={{ ['--p' as any]: p }}>
    <div className="swipe-bg" aria-hidden="true"><Icon n="box" /><span>{p >= 1 ? 'Release to move to pantry' : 'Move to pantry'}</span></div>
    <div ref={ref} className={'row' + (selected ? ' sel' : '')} style={{ transform: `translateX(${dx}px)`, transition: st.current?.on ? 'none' : undefined, touchAction: 'pan-y' }}
      onPointerDown={down} onPointerMove={moveP} onPointerUp={up} onPointerCancel={up}>
      <button className="cb" onClick={onToggle} aria-label={(selected ? 'Unselect ' : 'Select ') + i.n} aria-pressed={selected}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>
      <Art svg={ingPic(i.n, fd)} /><span className="nm">{cap(i.n)}{!!i.from.length && <small>{i.from.slice(0, 3).join(', ')}{i.from.length > 3 ? ' and more' : ''}</small>}</span>
      <span className="q">{qty(i.q, i.u)}{stock > 0 && <small>{qty(stock, i.u)} in pantry</small>}</span>
      <button className="ib mv" aria-label={'Move ' + i.n + ' to pantry'} onClick={() => { setOut(true); setDx(W()); setTimeout(onSwipe, 220) }}><Icon n="box" /></button>
    </div></div>;
}
