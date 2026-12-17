import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { addDays, dayNeeds, qty } from '@family-menu/planner';
import { useApp } from '../App';
import { supabase } from '../lib/supabase';
import { myDiner, weekSkips, type DinerRow } from '../lib/data';
import { CloseBtn, Icon, useToast } from '../lib/ui';
import { fmt } from './Week';

export const MEALS: [string, string][] = [['bf', 'Breakfast'], ['lunch', 'Lunch'], ['snack', 'Snack'], ['dinner', 'Dinner'], ['all', 'Whole day']];
const short = (d: DinerRow) => d.label.split(',')[0];
const refresh = (qc: ReturnType<typeof useQueryClient>, fid: string) => qc.invalidateQueries({ queryKey: ['family', fid] });

/** Admins can mark anyone; others only themselves. */
export function canMark(d: DinerRow, uid: string, admin: boolean) { return admin || d.user_id === uid }

/** Who is skipping which meals on one day. */
export function SkipSheet({ day }: { day: string }) {
  const { fd, fid, uid, admin } = useApp(); const toast = useToast(); const qc = useQueryClient(); const [busy, setBusy] = useState('');
  const on = (dn: string, slot: string) => fd.skips.some(s => s.diner_id === dn && s.day === day && s.slot === slot);
  async function toggle(d: DinerRow, slot: string) {
    if (!canMark(d, uid, admin)) return toast('Only an admin or ' + short(d) + ' can change this');
    setBusy(d.id + slot);
    const { error } = on(d.id, slot) ? await supabase.from('skips').delete().match({ diner_id: d.id, day, slot })
      : await supabase.from('skips').insert({ family_id: fid, diner_id: d.id, day, slot, marked_by: uid });
    setBusy(''); if (error) return toast(error.message); refresh(qc, fid);
  }
  return <div className="form"><CloseBtn />
    <div style={{ marginRight: 48 }}><h2>Who is eating, {fmt(day, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
      <p className="note" style={{ margin: '4px 0 0' }}>Mark the meals someone will miss. The shopping list and the quantities to cook go down for that day.</p></div>
    {fd.diners.map(d => <div key={d.id} className="skipper"><div className="who"><b>{short(d)}</b>{d.user_id === uid && <span className="pill">You</span>}{!canMark(d, uid, admin) && <small>Only an admin or {short(d)} can change this</small>}</div>
      <div className="toggles">{MEALS.map(([k, l]) => <button key={k} type="button" aria-pressed={on(d.id, k)} disabled={!canMark(d, uid, admin) || busy === d.id + k} onClick={() => toggle(d, k)}>{on(d.id, k) ? 'Skips ' : ''}{l}</button>)}</div></div>)}
  </div>;
}

/** "Eating: 3 of 4" chip for a day card. */
export function EatingChip({ day, onOpen }: { day: string; onOpen: (e: React.MouseEvent<HTMLButtonElement>) => void }) {
  const { fd } = useApp(); const out = new Set(fd.skips.filter(s => s.day === day).map(s => s.diner_id));
  const away = fd.diners.filter(d => out.has(d.id));
  return <button className="chip" onClick={onOpen} aria-label="Who is eating">
    <Icon n="user" />{away.length ? `${away.map(short).join(', ')} skipping` : `All ${fd.diners.length} eating`}</button>;
}

/** Mark a day as cooked: takes its ingredients out of the pantry, once. */
export function CookedButton({ d, plan, ws }: { d: number; plan: any; ws: string }) {
  const { fd, fid } = useApp(); const toast = useToast(); const qc = useQueryClient(); const [busy, setBusy] = useState(false);
  const day = addDays(ws, d); const done = fd.cooked.has(day);
  async function cook() {
    setBusy(true);
    const items = dayNeeds(plan, d, fd.lib, fd.settings, weekSkips(fd, ws)).map(i => ({ n: i.n.toLowerCase(), u: i.u, q: Math.round(i.q * 100) / 100 }));
    const inPantry = items.filter(i => fd.pantry.some(p => p.name.toLowerCase() === i.n && p.unit === i.u));
    const { error } = done ? await supabase.rpc('unmark_cooked', { p_family: fid, p_day: day }) : await supabase.rpc('mark_cooked', { p_family: fid, p_day: day, p_items: items });
    setBusy(false); if (error) return toast(error.message.replace(/^.*?: /, ''));
    await refresh(qc, fid);
    toast(done ? 'Put the ingredients back in the pantry' : inPantry.length ? `Cooked. Took ${inPantry.length} item${inPantry.length > 1 ? 's' : ''} out of the pantry` + (inPantry[0] ? ` (e.g. ${qty(inPantry[0].q, inPantry[0].u)} ${inPantry[0].n})` : '') : 'Marked cooked. Nothing from this day is in the pantry');
  }
  return <button className={'chip' + (done ? ' on' : '')} onClick={cook} disabled={busy} aria-pressed={done}><Icon n={done ? 'check' : 'pot'} />{done ? 'Cooked' : 'Mark cooked'}</button>;
}

/** Hearts for each person on a recipe. */
export function FavRow({ dishId }: { dishId: string }) {
  const { fd, fid, uid, admin } = useApp(); const toast = useToast(); const qc = useQueryClient();
  const has = (dn: string) => fd.favs.some(f => f.diner_id === dn && f.dish_id === dishId);
  async function toggle(d: DinerRow) {
    if (!canMark(d, uid, admin)) return toast('Only an admin or ' + short(d) + ' can change this');
    const { error } = has(d.id) ? await supabase.from('favourites').delete().match({ diner_id: d.id, dish_id: dishId })
      : await supabase.from('favourites').insert({ family_id: fid, diner_id: d.id, dish_id: dishId });
    if (error) return toast(error.message); refresh(qc, fid);
  }
  const me = myDiner(fd, uid); const list = [...fd.diners].sort((a, b) => (a.id === me?.id ? -1 : b.id === me?.id ? 1 : 0));
  return <div className="sec"><h3>Favourite of</h3><div className="favs">{list.map(d => <button key={d.id} className={'fav' + (has(d.id) ? ' on' : '')} aria-pressed={has(d.id)} disabled={!canMark(d, uid, admin)} onClick={() => toggle(d)}>
    <Icon n="heart" />{d.id === me?.id ? 'Me' : short(d)}</button>)}</div>
    <p className="note" style={{ margin: '6px 0 0' }}>Favourites come up a little more often in new menus.</p></div>;
}

/** Settings card: link your account to one of the diners. */
export function WhoAmI() {
  const { fd, fid, uid } = useApp(); const toast = useToast(); const qc = useQueryClient(); const me = myDiner(fd, uid);
  async function pick(id: string) {
    const { error } = await supabase.rpc('claim_diner', { p_family: fid, p_diner: id || null }); if (error) return toast(error.message.replace(/^.*?: /, ''));
    refresh(qc, fid); toast(id ? 'Linked. Your favourites and skipped meals are now yours.' : 'Unlinked');
  }
  return <section className="card"><h2>Which one is you?</h2><p>Link your account to one of the people who eat. Then you can mark your own favourites and the meals you will skip.</p>
    <div className="toggles">{fd.diners.map(d => <button key={d.id} type="button" aria-pressed={me?.id === d.id} disabled={!!d.user_id && d.user_id !== uid} onClick={() => pick(me?.id === d.id ? '' : d.id)}>{short(d)}{d.user_id && d.user_id !== uid ? ' (linked)' : ''}</button>)}</div></section>;
}
