import { addDays, prep } from '@family-menu/planner';
import { useApp } from '../App';
import { setTick, useTicks, useWeek } from '../lib/data';
import { WeekNav, fmt } from './Week';

export function PrepView() {
  const { fd, ws, fid } = useApp(); const w = useWeek(fd, ws)!; const tq = useTicks(fid, ws); const done = tq.data?.done || new Set<string>();
  const pr = prep(w.plan, fd.lib, fd.settings);
  const Task = ({ k, t, sub }: { k: string; t: string; sub?: string }) => <div className={'row' + (done.has(k) ? ' done' : '')}>
    <button className="cb" onClick={() => setTick(fid, ws, 'done', k, !done.has(k))} aria-label={'Done: ' + t} aria-pressed={done.has(k)}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>
    <span className="nm">{t}{sub && <small>{sub}</small>}</span></div>;
  const all = [...pr.sun.map(x => 'S:' + x.t), ...pr.gen.map(x => 'G:' + x[0]), ...pr.eve.flatMap(g => g.items.map(x => 'N:' + g.lab + ':' + x.t))]; const n = all.filter(k => done.has(k)).length;
  return <>
    <WeekNav />
    <div className="ph"><div><h1>Sunday prep</h1><p>Built from this week's menu, {fmt(addDays(ws, -1), { weekday: 'long', day: 'numeric', month: 'short' })}</p></div></div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, color: 'var(--mute)', fontWeight: 600, fontSize: 14 }}><div className="progress"><i style={{ width: (all.length ? n / all.length * 100 : 0) + '%' }} /></div>{n} of {all.length} done</div>
    <div className="cols">
      <section className="grp" style={{ ['--k' as any]: 'var(--pri)' }}><h2><span className="dot" />Sunday jobs<span className="n">{pr.sun.length + pr.gen.length}</span></h2>
        {pr.sun.map(x => <Task key={x.t} k={'S:' + x.t} t={x.t} sub={'For ' + x.from.join(', ')} />)}{pr.gen.map(x => <Task key={x[0]} k={'G:' + x[0]} t={x[0]} sub={x[1]} />)}</section>
      {pr.eve.map((g, i) => <section key={g.lab} className="grp" style={{ ['--k' as any]: 'var(--acc)', ['--i' as any]: i + 1 }}><h2><span className="dot" />{g.lab}<span className="n">{g.items.length}</span></h2>
        {g.items.map(x => <Task key={x.t} k={'N:' + g.lab + ':' + x.t} t={x.t} sub={'For ' + x.from.join(', ')} />)}</section>)}
    </div>
  </>;
}
