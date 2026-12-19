import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { addDays, dayNum, flags, generate, lunchProt, parseYmd, planningWeek, riceDay, summary, swapSlot, suggestFixes, applyPick, totals, dishCost, portions, hasTag, cantEat, dishLevel, DIET_NAME, type Day, type Slot, type Alt } from '@family-menu/planner';
import { dishPic, fruitPic, drinkPic } from '../lib/pic';
import { useApp } from '../App';
import { ConflictError, planInput, useWeek, weekSkips, writeWeek } from '../lib/data';
import { rupees } from '../lib/extras';
import { BudgetCard, useBudget } from './Budget';
import { Art, Icon, col, useSheet, useToast } from '../lib/ui';
import { RecipeSheet, typeOf, nameOf } from './Library';
import { CookedButton, EatingChip, SkipSheet } from './People';

const SLOTN: Record<Slot, string> = { drink: 'Mid-morning', bf: 'Breakfast', fruit: 'Fruit', lunch: 'Lunch', snack: 'Snack' };
const TAGN: Record<string, string> = { ck: 'Chicken', pn: 'Paneer', eg: 'Egg', fi: 'Fish' };
export const ymdToday = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}` };
export const fmt = (s: string, o: Intl.DateTimeFormatOptions) => parseYmd(s).toLocaleDateString('en-GB', o);

export function WeekNav() {
  const { ws, setWs } = useApp(); const pw = planningWeek();
  const lab = ws === pw ? 'Planning week' : dayNum(ws) < dayNum(pw) ? 'Earlier week' : 'Later week';
  return <div className="wknav"><button className="ib" onClick={() => setWs(addDays(ws, -7))} aria-label="Previous week"><Icon n="left" /></button><span>{lab}</span>
    <button className="ib" onClick={() => setWs(addDays(ws, 7))} aria-label="Next week"><Icon n="right" /></button>{ws !== pw && <button className="btn g" onClick={() => setWs(pw)}>Back to planning week</button>}</div>;
}

export function artFor(id: string | null | undefined, fd: ReturnType<typeof useApp>['fd'], cls = '') {
  if (!id) return ''; const f = fd.lib.fruits.find(o => o.id === id); if (f) return fruitPic(f, cls); const d = fd.lib.drinks.find(o => o.id === id); if (d) return drinkPic(d, cls);
  const x = fd.lib.dishes[id]; return x ? dishPic(x as any, cls) : '';
}

export function WeekView() {
  const { fd, ws, fid, admin, go } = useApp(); const w = useWeek(fd, ws)!; const toast = useToast(); const [popKey, setPop] = useState(''); const [anim, setAnim] = useState(0);
  const S = fd.settings, L = fd.lib, A = S.anchors; const saved = w.status === 'saved';
  const sum = summary(w.plan, L, S);
  const sat = new Date().getDay() === 6 && ws === planningWeek();
  async function save(next: Partial<typeof w>, msg?: string) {
    try { await writeWeek(fid, { ...w, ...next } as any); if (msg) toast(msg) }
    catch (e) { if (e instanceof ConflictError) toast('Someone else just changed this week. Showing their version.'); else toast('Could not save: ' + (e as Error).message) }
  }
  const lock = (d: number, s: Slot) => { const k = d + '.' + s; save({ locks: w.locks.includes(k) ? w.locks.filter(x => x !== k) : [...w.locks, k] }) };
  const pick = (d: number, picks: [Slot, string][]) => { if (!picks.length) return; const inp = planInput(fd, ws); const np = picks.reduce((p, [s, id]) => applyPick(inp, p, d, s, id), w.plan);
    setPop(d + '.' + picks[0][0]); save({ plan: np }, picks.length === 1 ? nameOf(picks[0][1], fd) + ' swapped in' : picks.length + ' dishes swapped in') };
  const swap = (d: number, s: Slot) => { const n = w.swap_count + 1; const np = swapSlot(planInput(fd, ws), w.plan, d, s, n + ':' + w.regen_count); if (!np) return toast('No other choice fits the rules here'); setPop(d + '.' + s); save({ plan: np, swap_count: n }) };
  const regen = () => { const r = w.regen_count + 1; setAnim(a => a + 1); save({ plan: generate(planInput(fd, ws), r, w.locks, w.plan), regen_count: r }, w.locks.length ? 'New suggestions. Locked items kept.' : 'Fresh menu suggested') };
  const gl: [number, number | null, string][] = [[sum.chicken, A.chicken.length, `chicken days of ${A.chicken.length} fixed`], [sum.paneer, A.paneer.length, `paneer days of ${A.paneer.length} fixed`], [sum.sprouts, A.sprouts.length, `sprouts days of ${A.sprouts.length} fixed`], [sum.iron, null, 'iron-rich days'], [sum.calcium, null, 'calcium-rich days'], [sum.onTarget, null, 'of 6 days on target']];
  return <>
    {sat && <div className="banner"><Icon n="bell" /><span>Next week's menu is ready. Lock what you like, then save it.</span></div>}
    <WeekNav />
    <div className="wkhead"><div><h1>{fmt(ws, { day: 'numeric', month: 'short' })} to {fmt(addDays(ws, 5), { day: 'numeric', month: 'short' })}</h1>
      <div className="sub"><span className={'st ' + (saved ? 'saved' : 'draft')}>{saved ? 'Saved' : 'Draft, not saved yet'}</span><span>{saved ? 'This week counts for rotation.' : 'Lock what you like, then suggest again for the rest.'}</span></div></div>
      <div className="acts">{saved ? null : <>
        <button className="btn" onClick={regen}><Icon n="refresh" />Suggest again</button>
        {admin && <button className="btn p" onClick={() => save({ status: 'saved' }, 'Week saved. It now counts for rotation.')}><Icon n="check" />Save week</button>}</>}</div></div>
    <BudgetCard plan={w.plan} />
    {saved && admin && createPortal(<button className="fab fab-sm" onClick={() => save({ status: 'draft' }, 'You can change this week again. Save it when you are done.')} aria-label="Edit this week again" title="Edit this week again"><Icon n="edit" /><span>Edit</span></button>, document.body)}
    <div className="glance">{gl.map(([n, of, l], i) => <div key={l} className={'gl' + (of != null && n !== of ? ' warn' : '')} style={{ ['--i' as any]: i }}><b>{n}</b><span>{l}</span></div>)}</div>
    <div className="days" key={anim}>
      <div className="sunday day" style={{ ['--i' as any]: 0 }}><div><h3>Prep Sunday, {fmt(addDays(ws, -1), { day: 'numeric', month: 'short' })}</h3><p style={{ marginTop: 8 }}>The day before this week starts: soak, grind, marinate and chop for the six days below.</p></div>
        <button className="btn" onClick={() => go('prep')}><Icon n="prep" />Open prep list</button></div>
      {w.plan.map((day, d) => <DayCard key={d} d={d} day={day} plan={w.plan} locks={w.locks} saved={saved} pop={popKey} onLock={lock} onSwap={swap} onPick={pick} />)}
    </div>
    <p className="fine">Protein, carbs and fibre are rough estimates in grams per adult portion per day, with dinner counted as {Math.round(S.dinnerShare * 100)}% of lunch. Targets can be changed in Settings.</p>
  </>;
}

function DayCard({ d, day, plan, locks, saved, pop, onLock, onSwap, onPick }: { d: number; day: Day; plan: Day[]; locks: string[]; saved: boolean; pop: string; onLock: (d: number, s: Slot) => void; onSwap: (d: number, s: Slot) => void; onPick: (d: number, picks: [Slot, string][]) => void }) {
  const { fd, ws } = useApp(); const { open } = useSheet(); const S = fd.settings, L = fd.lib.dishes, T = S.targets;
  const t = totals(day, fd.lib, S); const fl = flags(t, S); const [fixOpen, setFixOpen] = useState(false); const bud = useBudget(fd, plan, ws); const dayCost = bud ? bud.byDay[d] : null; const dayState = bud ? bud.dayStates[d] : 'none'; const lk = (k: Slot) => locks.includes(d + '.' + k);
  const kind = d === 5 ? 'Weekend lunch' : riceDay(d, S) ? 'Rice day' : 'Roti day';
  const dn = (id?: string | null, sm?: boolean) => id ? <button key={id} className={'dn' + (sm ? ' sm' : '')} style={col(typeOf(id, fd))} onClick={e => open(<RecipeSheet id={id} />, e.currentTarget)}>{nameOf(id, fd)}</button> : null;
  const dr = fd.lib.drinks.find(o => o.id === day.drink); const kid = S.diners.find(x => +x.age < 12);
  const alt = dr && !dr.kid && kid ? `For ${kid.label.split(',')[0].toLowerCase()}: ${(fd.lib.drinks.find(o => o.kid && o.id !== day.drink && fd.lib.enabled(o.id)) || { name: 'Buttermilk' }).name}` : '';
  // mixed food rules: who eats the second dish in this slot
  const forOthers = (k: keyof Alt) => { const a = day.alt?.[k]; if (!a) return null; const cur = k === 'lunch' ? day.lunch?.main : (day as any)[k];
    const it: any = L[cur] || fd.lib.drinks.find(o => o.id === cur); const who = cantEat(dishLevel(it), S).map(i => S.diners[i]);
    if (!who.length) return null; return <div className="altfor"><span>For {who.map(x => x.label).join(', ')} <em>({[...new Set(who.map(x => DIET_NAME[x.diet || 'nonveg']))].join(', ')})</em></span>{dn(a, true)}</div> };
  const chut = (id?: string | null) => { const x = id ? L[id] : null; return x?.chut?.length ? 'with ' + x.chut.map(c => L[c]?.name).filter(Boolean).join(' + ') : '' };
  const sn = day.snack ? L[day.snack] : undefined;
  const row = (k: Slot, inner: React.ReactNode, type: string, note = '') => <li key={k} className={'slot' + (lk(k) ? ' lk' : '') + (pop === d + '.' + k ? ' pop' : '')} style={col(type)}>
    <span className="sa"><Art svg={artFor(k === 'lunch' ? day.lunch?.main : (day as any)[k], fd)} /></span>
    <div className="sl"><small>{SLOTN[k]}</small>{inner}{note && <span className="note">{note}</span>}</div>
    {!saved && <div className="tools"><button className={'ib' + (lk(k) ? ' on' : '')} onClick={() => onLock(d, k)} aria-label={(lk(k) ? 'Unlock ' : 'Lock ') + SLOTN[k]} aria-pressed={lk(k)}><Icon n={lk(k) ? 'lock' : 'unlock'} /></button>
      {!lk(k) && <button className="ib" onClick={() => onSwap(d, k)} aria-label={'Swap ' + SLOTN[k]}><Icon n="swap" /></button>}</div>}
  </li>;
  const lu = day.lunch || {};
  const bars: [string, number, number, boolean][] = [['Protein', t.p, T.protein, fl.includes('Low protein')], ['Fibre', t.f, T.fibre, fl.includes('Low fibre')], ['Carbs', t.c, T.carbs, fl.includes('Carb-heavy')]];
  return <article className="day" style={{ ['--i' as any]: d + 1 }}>
    <header><div><h3>{fmt(addDays(ws, d), { weekday: 'short', day: 'numeric', month: 'short' })}</h3><span className="kind">{kind}</span></div><span className="dh-r">{dayCost != null && <span className={'dcost s-' + dayState} title={dayState === 'over' ? 'Over the daily limit' : 'Food cost for the day'}>{dayState === 'over' && <Icon n="bell" />}{rupees(dayCost)}</span>}{!fl.length && <span className="ok">On target</span>}</span></header>
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 2 }}>
      {row('drink', <><div className="names">{dn(day.drink)}</div>{forOthers('drink')}</>, 'dr', day.alt?.drink ? '' : alt)}
      {row('bf', <><div className="names">{dn(day.bf)}</div>{forOthers('bf')}</>, 'b', chut(day.bf))}
      {row('fruit', <div className="names">{dn(day.fruit)}</div>, 'fr')}
      {row('lunch', <><div className="names">{dn(lu.main)}{(['rice', 'bread', 'side'] as const).filter(k => lu[k]).map(k => <span key={k} style={{ display: 'contents' }}><span className="plus">+</span>{dn(lu[k], true)}</span>)}</div>{forOthers('lunch')}</>, d === 5 ? 'w' : 'l', lunchProt(L, lu).map(p => TAGN[p]).join(', '))}
      {row('snack', <><div className="names">{dn(day.snack)}</div>{forOthers('snack')}</>, 's', [chut(day.snack), hasTag(sn, 'sp') ? 'Sprouts can stand in for dinner' : hasTag(sn, 'dn') ? 'Can stand in for dinner' : ''].filter(Boolean).join(' · '))}
    </ul>
    <div className="dinner">Dinner: lunch carried forward, about {Math.round(S.dinnerShare * 100)}% of a portion</div>
    <div className="daytools"><EatingChip day={addDays(ws, d)} onOpen={e => open(<SkipSheet day={addDays(ws, d)} />, e.currentTarget)} />{saved && dayNum(addDays(ws, d)) <= dayNum(ymdToday()) + 1 && <CookedButton d={d} plan={plan} ws={ws} />}</div>
    <div className="bars">{bars.map(([n, v, tg, lo]) => { const max = tg * 1.5; return <div key={n} className={'bar' + (lo ? ' lo' : '')} style={{ ['--k' as any]: 'var(--pri)' }}><span>{n}</span><div className="tr"><div className="fl" style={{ width: Math.min(100, v / max * 100) + '%' }} /><div className="tg" style={{ left: tg / max * 100 + '%' }} /></div><em>{Math.round(v)} / {tg} g</em></div> })}</div>
    {!!fl.length && <div className="flags">{fl.map(f => <span key={f} className="flag">{f}</span>)}</div>}
    {(!!fl.length || fixOpen) && <Fixes d={d} day={day} plan={plan} locks={locks} saved={saved} fl={fl} onPick={onPick} show={fixOpen} setShow={setFixOpen} />}
  </article>;
}

/** Off-target day: swaps from My recipes that fix it. Tap cards to choose (one per meal), see the result, then Done puts them in the menu. */
function Fixes({ d, plan, locks, saved, fl, onPick, show, setShow }: { d: number; day: Day; plan: Day[]; locks: string[]; saved: boolean; fl: string[]; onPick: (d: number, picks: [Slot, string][]) => void; show: boolean; setShow: (v: boolean) => void }) {
  const { fd, ws } = useApp(); const [chosen, setChosen] = useState<Partial<Record<Slot, string>>>({});
  const S = fd.settings, T = S.targets;
  const fixes = useMemo(() => show && fl.length ? suggestFixes(planInput(fd, ws), plan, d, 8).filter(f => !locks.includes(d + '.' + f.slot)) : [], [show, fd, plan, d, locks]);
  const picks = Object.entries(chosen) as [Slot, string][];
  const preview = useMemo(() => { if (!picks.length) return null; const inp = planInput(fd, ws); const np = picks.reduce((p, [s, id]) => applyPick(inp, p, d, s, id), plan); const t = totals(np[d], fd.lib, S); return { t, fl: flags(t, S) } }, [chosen, plan, fd]);
  const what = fl.includes('Carb-heavy') ? 'cut carbs' : fl.includes('Low protein') ? 'add protein' : 'add fibre';
  const fmtD = (v: number, n: string) => Math.abs(v) < 2 ? null : <span className={'dl ' + ((n === 'carbs' ? v < 0 : v > 0) ? 'good' : 'bad')}>{v > 0 ? '+' : '−'}{Math.round(Math.abs(v))} g {n}</span>;
  // budget impact of each swap, for the whole family
  const costD = (from: string | null, to: string) => { const L = fd.lib.dishes; if (!from || !L[from] || !L[to]) return null; const P = portions(S) * (['l', 'w'].includes(L[to].type) ? 1 + S.dinnerShare : 1);
    const v = (dishCost(L[to], fd.lib, fd.prices || {}).cost - dishCost(L[from], fd.lib, fd.prices || {}).cost) * P; if (Math.abs(v) < 5) return null;
    return <span className={'dl ' + (v < 0 ? 'good' : 'bad')}>{v > 0 ? '+' : '−'}{rupees(Math.abs(v))}</span> };
  const toggle = (f: { slot: Slot; id: string }) => setChosen(c => { const n = { ...c }; if (n[f.slot] === f.id) delete n[f.slot]; else n[f.slot] = f.id; return n });
  const finish = () => { if (picks.length) onPick(d, picks); setChosen({}); setShow(false) };
  const cancel = () => { setChosen({}); setShow(false) };
  if (!show) return fl.length ? <div className="fixes"><button className="btn fixbtn" onClick={() => setShow(true)}><Icon n="sparkle" />See swaps to {what}</button></div> : null;
  return <div className="fixes open" role="region" aria-label="Swaps for this day">
    <h4>Choose swaps, then tap Done</h4>
    <p className="note">Tap a dish to choose it; tap again to unchoose. You can choose one for each meal. Nothing changes until you tap Done.</p>
    {saved && <p className="note warnline">This week is saved. Tap Edit again at the top of the week to make changes.</p>}
    {!fixes.length && <p className="note">Nothing in My recipes fixes this day. Add lighter dishes from All recipes, or change the targets in Settings.</p>}
    <div className="fixgrid">{fixes.map(f => { const nm = nameOf(f.id, fd); const on = chosen[f.slot] === f.id; const other = !!chosen[f.slot] && !on;
      return <button key={f.slot + f.id} className={'fixcard' + (on ? ' on' : '') + (other ? ' dim' : '')} disabled={saved} aria-pressed={on} style={col(typeOf(f.id, fd))} onClick={() => toggle(f)}>
        <span className="fa"><Art svg={artFor(f.id, fd)} /></span>
        <span className="fx"><small>{SLOTN[f.slot]} · instead of {nameOf(f.from || '', fd)}</small><b>{nm}</b><span className="dls">{fmtD(f.dc, 'carbs')}{fmtD(f.dp, 'protein')}{fmtD(f.df, 'fibre')}{costD(f.from, f.id)}</span></span>
        <span className="fsel" aria-hidden="true">{on && <Icon n="check" />}</span></button> })}</div>
    {preview && <div className={'fixprev' + (preview.fl.length ? '' : ' ok')}><b>{preview.fl.length ? 'After these swaps: ' + preview.fl.join(', ').toLowerCase() : 'After these swaps: on target'}</b>
      <span>Protein {Math.round(preview.t.p)}/{T.protein} g · Carbs {Math.round(preview.t.c)}/{T.carbs} g · Fibre {Math.round(preview.t.f)}/{T.fibre} g</span></div>}
    <div className="fixacts"><button className="btn" onClick={cancel}>Cancel</button>
      <button className="btn p" disabled={saved} onClick={finish}><Icon n="check" />{picks.length ? `Done, swap ${picks.length}` : 'Done'}</button></div>
  </div>;
}

