import { useState } from 'react';
import { addDays, applyPantry, CATEGORIES, portions, qty, shopping, type ShopItem } from '@family-menu/planner';
import { useQueryClient } from '@tanstack/react-query';
import { ingArt } from '@family-menu/art';
import { useApp } from '../App';
import { setTick, useTicks, useWeek, weekSkips } from '../lib/data';
import { addStock } from './Pantry';
import { Art, Icon, useToast } from '../lib/ui';
import { WeekNav, fmt } from './Week';

const CATCOL: Record<string, [string, string]> = { veg: ['--sd', '--sdk'], fruit: ['--fr', '--frk'], meat: ['--w', '--wk'], dairy: ['--r', '--rk'], dal: ['--l', '--lk'], grain: ['--br', '--brk'], nuts: ['--b', '--bk'], spice: ['--c', '--ck'] };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ShopView() {
  const { fd, ws, fid, uid } = useApp(); const w = useWeek(fd, ws)!; const tq = useTicks(fid, ws); const toast = useToast(); const qc = useQueryClient(); const [last, setLast] = useState(''); const [busy, setBusy] = useState(false);
  const all = applyPantry(shopping(w.plan, fd.lib, fd.settings, weekSkips(fd, ws)), fd.pantry);
  const stocked = all.filter(i => i.need <= 1e-9); const items: ShopItem[] = all.filter(i => i.need > 1e-9).map(i => ({ ...i, q: i.need }));
  const stockOf = Object.fromEntries(all.map(i => [i.key, i.stock])); const have = tq.data?.have || new Set<string>();
  const left = items.filter(i => !have.has(i.key)), got = items.filter(i => have.has(i.key)); const pct = items.length ? Math.round(got.length / items.length * 100) : 0;
  const tick = (i: ShopItem) => { setLast(i.key); setTick(fid, ws, 'have', i.key, !have.has(i.key)) };
  const Row = ({ i }: { i: ShopItem }) => <div className={'row' + (have.has(i.key) ? ' done' : '') + (i.key === last ? ' moved' : '')}>
    <button className="cb" onClick={() => tick(i)} aria-label={'Already have ' + i.n} aria-pressed={have.has(i.key)}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>
    <Art svg={ingArt(i.n, 'ia')} /><span className="nm">{cap(i.n)}{!!i.from.length && <small>{i.from.slice(0, 3).join(', ')}{i.from.length > 3 ? ' and more' : ''}</small>}</span><span className="q">{qty(i.q, i.u)}{stockOf[i.key] > 0 && <small>{qty(stockOf[i.key], i.u)} in pantry</small>}</span></div>;
  async function stockUp() { const t = items.filter(i => have.has(i.key)); if (!t.length) return toast('Tick what you bought first'); setBusy(true);
    try { await addStock(fid, uid, fd, t.map(i => ({ n: i.n, u: i.u, q: i.q }))); for (const i of t) await setTick(fid, ws, 'have', i.key, false); await qc.invalidateQueries({ queryKey: ['family', fid] }); toast(`${t.length} item${t.length > 1 ? 's' : ''} put in the pantry`) }
    catch (e) { toast((e as Error).message) } finally { setBusy(false) } }
  async function copy() {
    const txt = `Shopping, week of ${fmt(ws, { day: 'numeric', month: 'short' })}\n` + CATEGORIES.map(([k, l]) => { const g = left.filter(i => i.cat === k); return g.length ? `\n${l}\n` + g.map(i => `- ${i.n}: ${qty(i.q, i.u)}`).join('\n') : '' }).join('\n');
    try { await navigator.clipboard.writeText(txt.trim()); toast('Shopping list copied') } catch { toast('Copy did not work on this device') }
  }
  return <>
    <WeekNav />
    <div className="ph"><div><h1>Shopping list</h1><p>{fmt(ws, { day: 'numeric', month: 'short' })} to {fmt(addDays(ws, 5), { day: 'numeric', month: 'short' })} · for {+portions(fd.settings).toFixed(2)} adult portions · salt, oil, turmeric and chilli powder assumed</p></div>
      <div className="acts"><button className="btn" onClick={stockUp} disabled={busy || !got.length}><Icon n="download" />Put ticked in pantry</button><button className="btn p" onClick={copy}><Icon n="copy" />Copy list</button></div></div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, color: 'var(--mute)', fontWeight: 600, fontSize: 14 }}><div className="progress"><i style={{ width: pct + '%' }} /></div>{got.length} of {items.length} ticked</div>
    <div className="cols">
      {CATEGORIES.map(([k, l], gi) => { const g = left.filter(i => i.cat === k).sort((a, b) => a.n.localeCompare(b.n)); if (!g.length) return null; const [a, b] = CATCOL[k];
        return <section key={k} className="grp" style={{ ['--t' as any]: `var(${a})`, ['--k' as any]: `var(${b})`, ['--i' as any]: gi }}><h2><span className="dot" />{l}<span className="n">{g.length}</span></h2>{g.map(i => <Row key={i.key} i={i} />)}</section> })}
      {!left.length && <div className="empty">Everything is ticked. Enjoy the cooking.</div>}
      {!!got.length && <section className="grp" style={{ ['--k' as any]: 'var(--mute)' }}><h2><span className="dot" />Already have<span className="n">{got.length}</span></h2>{got.map(i => <Row key={i.key} i={i} />)}</section>}
      {!!stocked.length && <section className="grp" style={{ ['--k' as any]: 'var(--pri)' }}><h2><span className="dot" />In the pantry<span className="n">{stocked.length}</span></h2>{stocked.map(i => <div key={i.key} className="row done"><Art svg={ingArt(i.n, 'ia')} /><span className="nm">{cap(i.n)}<small>Enough at home</small></span><span className="q">{qty(i.q, i.u)}</span></div>)}</section>}
    </div>
  </>;
}
