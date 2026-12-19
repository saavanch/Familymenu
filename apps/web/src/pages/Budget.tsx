// Food budget: this week's cost against the weekly budget, day by day against a daily limit, what costs most,
// and the limits themselves. Going over only warns (colour, a gentle shake and a notification); it never blocks planning.
import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { addDays, dishCost, portions, weekCost, type Day, type Prices } from '@family-menu/planner';
import { useApp } from '../App';
import { supabase } from '../lib/supabase';
import { useWeek, weekSkips, type FamilyData } from '../lib/data';
import { notify, rupees } from '../lib/extras';
import { Icon, useSheet, useToast } from '../lib/ui';
import { RecipeSheet } from './Library';
import { WeekNav, fmt } from './Week';

export type BState = 'none' | 'ok' | 'near' | 'over';
export interface Budget { cost: number; known: number; byDay: number[]; week: number; day: number; alert: number; weekState: BState; dayStates: BState[] }
const state = (c: number, lim: number, alert: number): BState => !lim ? 'none' : c > lim ? 'over' : c >= lim * alert / 100 ? 'near' : 'ok';

/** This week's cost and where it stands against the family's limits. */
const cache = new WeakMap<object, { fd: FamilyData; ws: string; v: Budget | null }>();
export function useBudget(fd: FamilyData, plan: Day[] | undefined, ws: string): Budget | null {
  return useMemo(() => { if (!plan) return null; const hit = cache.get(plan); if (hit && hit.fd === fd && hit.ws === ws) return hit.v; const v = calc(); cache.set(plan, { fd, ws, v }); return v;
    function calc(): Budget | null { const c = weekCost(plan!, fd.lib, fd.settings, fd.prices || {}, weekSkips(fd, ws)); if (!c.cost) return null;
    const week = +fd.settingsRow?.budget_week || 0, day = +fd.settingsRow?.profile?.budgetDay || 0, alert = +fd.settingsRow?.profile?.budgetAlert || 90;
    return { ...c, week, day, alert, weekState: state(c.cost, week, alert), dayStates: c.byDay.map(x => state(x, day, alert)) } } }, [plan, fd, ws]);
}
/** Quietly tells the family (once) when the week or a day goes near or over its limit. */
export function useBudgetAlerts(b: Budget | null, ws: string, fid: string) {
  useEffect(() => { if (!b) return;
    if (b.weekState === 'over') notify(fid, { kind: 'budget', title: "This week's menu is over budget", body: `About ${rupees(b.cost)} against your ${rupees(b.week)} weekly budget. Swap a few dear dishes, or tap Suggest again for a cheaper menu.`, link: 'budget', dedupe: `budget-${ws}-over` }).catch(() => { });
    else if (b.weekState === 'near') notify(fid, { kind: 'budget', title: "This week's menu is close to the budget", body: `About ${rupees(b.cost)}: ${Math.round(b.cost / b.week * 100)}% of your ${rupees(b.week)} weekly budget.`, link: 'budget', dedupe: `budget-${ws}-near` }).catch(() => { });
    const over = b.dayStates.map((s, i) => s === 'over' ? i : -1).filter(i => i >= 0);
    if (over.length) notify(fid, { kind: 'budget', title: over.length === 1 ? `${fmt(addDays(ws, over[0]), { weekday: 'long' })} is over the daily limit` : `${over.length} days are over the daily limit`, body: `Your daily limit is ${rupees(b.day)}. Open Budget to see which dishes cost most.`, link: 'budget', dedupe: `budget-${ws}-days-${over.join('')}` }).catch(() => { });
  }, [b?.weekState, b?.dayStates.join(), ws]);
}
export const STATE_TEXT: Record<BState, string> = { none: '', ok: 'Within budget', near: 'Close to the budget', over: 'Over budget' };

export function BudgetView() {
  const { fd, ws, fid, admin } = useApp(); const w = useWeek(fd, ws); const b = useBudget(fd, w?.plan, ws); const { open } = useSheet(); useBudgetAlerts(b, ws, fid);
  const P = portions(fd.settings);
  // what costs most this week (whole family, all meals of that dish)
  const dear = useMemo(() => { if (!w) return []; const c: Record<string, number> = {};
    w.plan.forEach(day => { for (const id of [day.bf, day.snack, day.lunch?.main, day.lunch?.side, day.lunch?.rice, day.lunch?.bread]) { if (!id || !fd.lib.dishes[id]) continue;
      const x = fd.lib.dishes[id]; c[id] = (c[id] || 0) + dishCost(x, fd.lib, fd.prices as Prices).cost * P * (['l', 'w', 'r', 'br', 'sd'].includes(x.type) ? 1 + fd.settings.dinnerShare : 1) } });
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6) }, [w, fd]);
  const max = b ? Math.max(...b.byDay, b.day || 0, 1) : 1;
  return <>
    <WeekNav />
    <div className="ph"><div><h1>Food budget</h1><p>{fmt(ws, { day: 'numeric', month: 'short' })} to {fmt(addDays(ws, 5), { day: 'numeric', month: 'short' })}. Costs use what you paid on scanned bills, and typical local prices for everything else. Going over only warns you; you can still plan anything.</p></div></div>
    {!b ? <div className="empty">No costs yet for this week.</div> : <>
      <section className={'bigbudget s-' + b.weekState}>
        <div className="bb-ring" style={{ ['--p' as any]: b.week ? Math.min(1, b.cost / b.week) : 0 }}><div><b>{rupees(b.cost)}</b><span>{b.week ? `of ${rupees(b.week)}` : 'this week'}</span></div></div>
        <div className="bb-text"><h2>{b.week ? STATE_TEXT[b.weekState] : 'No weekly budget set'}</h2>
          <p>{b.week ? (b.weekState === 'over' ? `${rupees(b.cost - b.week)} over this week. Swap a few of the dishes below for cheaper ones, or tap Suggest again on the Week page.` : `${rupees(b.week - b.cost)} left this week.`) : 'Set a weekly budget below, and the planner will try to stay within it.'}</p>
          {b.known < .85 && <p className="note">Some ingredients have no price yet, so the real total may be a little higher.</p>}</div></section>
      <section className="card daybars"><h2>Day by day</h2>{b.day > 0 && <p className="note">Daily limit {rupees(b.day)}: the dashed line.</p>}
        <div className="bars">{b.byDay.map((c, i) => <div key={i} className={'bar s-' + b.dayStates[i]}>
          <span className="bv">{rupees(c)}</span><div className="bt"><i style={{ height: (c / max * 100) + '%' }} />{b.day > 0 && <em style={{ bottom: (b.day / max * 100) + '%' }} />}</div>
          <span className="bd">{fmt(addDays(ws, i), { weekday: 'short' })}</span></div>)}</div></section>
      <section className="card"><h2>What costs most this week</h2><ul className="dear">{dear.map(([id, c]) => <li key={id}><button className="lnk" onClick={e => open(<RecipeSheet id={id} />, e.currentTarget)}>{fd.lib.dishes[id].name}</button><b>{rupees(c)}</b></li>)}</ul>
        <p className="note">To cut the cost, swap one of these on the Week page. The swap options show how each choice changes the cost.</p></section>
    </>}
    {admin && <Limits />}
  </>;
}

/** The limits: weekly budget, an optional daily limit, and when to warn. */
function Limits() {
  const { fd, fid } = useApp(); const qc = useQueryClient(); const toast = useToast(); const pr = fd.settingsRow?.profile || {};
  const [week, setWeek] = useState(fd.settingsRow?.budget_week ? String(fd.settingsRow.budget_week) : ''); const [day, setDay] = useState(pr.budgetDay ? String(pr.budgetDay) : ''); const [alert, setAlert] = useState<number>(pr.budgetAlert || 90);
  async function save(e: React.FormEvent) { e.preventDefault();
    const { error } = await supabase.from('family_settings').update({ budget_week: +week > 0 ? +week : null, profile: { ...pr, budgetDay: +day > 0 ? +day : null, budgetAlert: alert } }).eq('family_id', fid);
    if (error) return toast('Could not save: ' + error.message); await supabase.rpc('discard_drafts', { p_family: fid }); qc.invalidateQueries({ queryKey: ['family', fid] }); toast('Budget saved. New menus will try to stay within it.') }
  return <section className="card limits"><h2>Your limits</h2>
    <form onSubmit={save}>
      <label className="f"><span className="lb">Weekly food budget</span><span className="custom-row"><span className="rs">₹</span><span className="pq"><input type="number" min="0" step="100" inputMode="numeric" placeholder="No limit" value={week} onChange={e => setWeek(e.target.value)} /></span></span>
        <small className="note">Menus are planned to stay within this.</small></label>
      <label className="f"><span className="lb">Daily limit (optional)</span><span className="custom-row"><span className="rs">₹</span><span className="pq"><input type="number" min="0" step="50" inputMode="numeric" placeholder="No limit" value={day} onChange={e => setDay(e.target.value)} /></span></span>
        <small className="note">A day that goes over is marked on the Week page.</small></label>
      <div className="f"><span className="lb">Warn me when the week reaches</span><div className="seg big" role="group" aria-label="Warn at">{[80, 90, 100].map(p => <button type="button" key={p} aria-pressed={alert === p} onClick={() => setAlert(p)}>{p}%</button>)}</div>
        <small className="note">You get a notification and the budget bar turns amber, then red when over. Nothing is blocked.</small></div>
      <button className="btn p big">Save limits</button></form></section>;
}

/** The compact budget card on the Week page; tap it to open the Budget page. */
export function BudgetCard({ plan }: { plan: Day[] }) {
  const { fd, ws, fid, go } = useApp(); const b = useBudget(fd, plan, ws); useBudgetAlerts(b, ws, fid); if (!b) return null;
  const pct = b.week ? Math.min(100, b.cost / b.week * 100) : 0; const max = Math.max(...b.byDay, 1);
  return <button className={'budget2 s-' + b.weekState} onClick={() => go('budget')} aria-label={`Food budget: about ${rupees(b.cost)} this week${b.week ? ` of ${rupees(b.week)}, ${STATE_TEXT[b.weekState]}` : ''}. Open the budget page`}>
    <span className="b2-ic"><Icon n="cart" /></span>
    <span className="b2-main"><span className="b2-top"><b>{rupees(b.cost)}</b><span>{b.week ? `of ${rupees(b.week)} this week` : "this week's food"}</span>{b.weekState !== 'none' && <em>{STATE_TEXT[b.weekState]}</em>}</span>
      {b.week > 0 ? <span className="progress"><i style={{ width: pct + '%' }} /></span> : <span className="b2-set">Set a budget</span>}</span>
    <span className="b2-days" aria-hidden="true">{b.byDay.map((c, i) => <i key={i} className={'s-' + b.dayStates[i]} style={{ height: Math.max(12, c / max * 100) + '%' }} />)}</span>
    <Icon n="right" /></button>;
}
