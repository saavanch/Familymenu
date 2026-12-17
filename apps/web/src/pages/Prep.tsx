import { addDays, inUnit, prep, qty, type PrepNeed } from '@family-menu/planner';
import { useApp } from '../App';
import { setTick, useTicks, useWeek } from '../lib/data';
import { col, Icon, useSheet } from '../lib/ui';
import { WeekNav, fmt } from './Week';
import { RecipeSheet, typeOf } from './Library';
import { prefUnit } from './Pantry';

const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s;

/** Sunday and evening-before jobs, each with how much to prepare for this family and a link to the recipe it is for. */
export function PrepView() {
  const { fd, ws, fid } = useApp(); const w = useWeek(fd, ws)!; const tq = useTicks(fid, ws); const done = tq.data?.done || new Set<string>(); const { open } = useSheet();
  const pr = prep(w.plan, fd.lib, fd.settings);
  const amount = (x: PrepNeed) => { const v = inUnit(x.n, x.q, x.u, prefUnit(fd, x.n)); return qty(v.q, v.u) };
  const Task = ({ k, t, need, ids, sub }: { k: string; t: string; need: PrepNeed[]; ids: string[]; sub?: string }) => { const on = done.has(k);
    return <div className={'ptask' + (on ? ' done' : '')}>
      <button className="cb" onClick={() => setTick(fid, ws, 'done', k, !on)} aria-label={(on ? 'Not done: ' : 'Done: ') + t} aria-pressed={on}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>
      <div className="pbody"><p className="pt">{t}</p>
        {!!need.length && <ul className="pneed" aria-label="How much">{need.map(x => <li key={x.n + x.u}><span>{cap(x.n)}</span><b>{amount(x)}</b></li>)}</ul>}
        {sub && <p className="psub">{sub}</p>}
        {!!ids.length && <div className="pfor"><span>For</span>{ids.map(id => <button key={id} className="dn sm" style={col(typeOf(id, fd))} onClick={e => open(<RecipeSheet id={id} />, e.currentTarget)}>{fd.lib.dishes[id]?.name}<Icon n="right" /></button>)}</div>}
      </div></div> };
  const all = [...pr.sun.map(x => 'S:' + x.t), ...pr.gen.map(x => 'G:' + x.t), ...pr.eve.flatMap(g => g.items.map(x => 'N:' + g.lab + ':' + x.t))]; const n = all.filter(k => done.has(k)).length;
  return <>
    <WeekNav />
    <div className="ph"><div><h1>Prep</h1><p>Jobs to do ahead, from this week's menu. Amounts are for your whole family. Tap a dish to see its recipe.</p></div></div>
    <div className="pprog"><div className="progress"><i style={{ width: (all.length ? n / all.length * 100 : 0) + '%' }} /></div><span>{n} of {all.length} done</span></div>
    <div className="cols">
      <section className="grp" style={{ ['--k' as any]: 'var(--pri)' }}><h2><span className="dot" />Sunday, {fmt(addDays(ws, -1), { day: 'numeric', month: 'short' })}<span className="n">{pr.sun.length + pr.gen.length}</span></h2>
        {pr.sun.map(x => <Task key={x.t} k={'S:' + x.t} t={x.t} need={x.need} ids={x.ids} />)}{pr.gen.map(x => <Task key={x.t} k={'G:' + x.t} t={x.t} need={x.need} ids={x.ids} sub={x.ids.length ? '' : x.sub} />)}</section>
      {pr.eve.map((g, i) => <section key={g.lab} className="grp" style={{ ['--k' as any]: 'var(--acc)', ['--i' as any]: i + 1 }}><h2><span className="dot" />{g.lab}<span className="n">{g.items.length}</span></h2>
        {g.items.map(x => <Task key={x.t} k={'N:' + g.lab + ':' + x.t} t={x.t} need={x.need} ids={x.ids} />)}</section>)}
    </div>
  </>;
}
