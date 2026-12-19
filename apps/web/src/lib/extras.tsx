// Shared bits for health, money, notifications and store links.
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HEALTH_LABELS, type Health } from '@family-menu/planner';
import { supabase } from './supabase';
import { Icon, useSheet, useToast } from './ui';

/* ---------- money ---------- */
export const rupees = (n: number) => '₹' + (n >= 100 ? Math.round(n / 5) * 5 : Math.round(n)).toLocaleString('en-IN');

/* ---------- health meter: five steps from "Have rarely" (red) to "Great" (green) ---------- */
export function HealthMeter({ h, size = 'md', showNotes = false }: { h: Health; size?: 'sm' | 'md' | 'lg'; showNotes?: boolean }) {
  return <div className={'hm hm-' + size} role="img" aria-label={`How healthy: ${h.label}, ${h.level} of 5${h.notes.length ? '. ' + h.notes.join(', ') : ''}`}>
    <span className="hm-bar" aria-hidden="true">{[1, 2, 3, 4, 5].map(i => <i key={i} className={i <= h.level ? 'on l' + h.level : ''} />)}</span>
    {size !== 'sm' && <span className="hm-lab"><Icon n="sparkle" />{h.label}</span>}
    {showNotes && !!h.notes.length && <span className="hm-notes">{h.notes.map(n => <em key={n}>{n}</em>)}</span>}
  </div>;
}
/** A short, plain explanation of the meter, shown under it on a recipe. */
export const HEALTH_HELP = 'Every dish starts at 60. Protein, fibre, whole grains and millets, vegetables, greens, pulses and fermenting add points; deep-frying, refined flour or sugar, rich fats, heavy portions and carbs from polished grain take points away. Scored per adult portion. A guide for planning, not medical advice.';
export { HEALTH_LABELS };

/* ---------- where to buy ---------- */
/** One tap opens the store's own search for the item. Prices change by area and time, so the stores show them. */
export const STORES: [string, (q: string) => string][] = [
  ['Blinkit', q => `https://blinkit.com/s/?q=${encodeURIComponent(q)}`],
  ['BigBasket', q => `https://www.bigbasket.com/ps/?q=${encodeURIComponent(q)}`],
  ['Instamart', q => `https://www.swiggy.com/instamart/search?custom_back=true&query=${encodeURIComponent(q)}`],
  ['Zepto', q => `https://www.zeptonow.com/search?query=${encodeURIComponent(q)}`],
  ['Amazon', q => `https://www.amazon.in/s?k=${encodeURIComponent(q)}&i=nowstore`],
  ['DMart', q => `https://www.dmart.in/search?searchTerm=${encodeURIComponent(q)}`],
];
export function StoreLinks({ q }: { q: string }) {
  return <div className="stores"><p className="note">Check today's price for {q}:</p>
    <div className="storegrid">{STORES.map(([n, u]) => <a key={n} className="btn store" href={u(q)} target="_blank" rel="noopener noreferrer">{n}<Icon n="right" /></a>)}</div></div>;
}

/* ---------- notifications ---------- */
export interface Note { id: string; kind: string; title: string; body: string | null; link: string | null; read_by: string[]; hidden_by?: string[]; created_at: string }
export function useNotes(fid: string, live = false) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['notifications', fid], queryFn: async () => { const { data, error } = await supabase.from('notifications').select('id,kind,title,body,link,read_by,hidden_by,created_at').eq('family_id', fid).order('created_at', { ascending: false }).limit(80); if (error) return [] as Note[]; const { data: u } = await supabase.auth.getUser(); return ((data || []) as Note[]).filter(n => !(n.hidden_by || []).includes(u?.user?.id || '')) }, staleTime: 30_000 });
  // only one live connection (the bell's); a second subscribe on the same channel would throw
  useEffect(() => { if (!live) return; const ch = supabase.channel('notes-' + fid + '-' + Math.random().toString(36).slice(2, 7)).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `family_id=eq.${fid}` }, p => {
      qc.setQueryData(['notifications', fid], (o: Note[] = []) => [p.new as Note, ...o.filter(n => n.id !== (p.new as Note).id)]); popUp(p.new as Note) }).subscribe();
    return () => { supabase.removeChannel(ch) } }, [fid, live]);
  return q;
}
/** Shows a pop-up for a new notification: inside the app always, and from the phone or computer too when allowed. */
const popSubs = new Set<(n: Note) => void>();
function popUp(n: Note) { popSubs.forEach(f => f(n));
  try { if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') navigator.serviceWorker?.ready.then(r => r.showNotification(n.title, { body: n.body || '', icon: import.meta.env.BASE_URL + 'icon-192.png', tag: n.id })) } catch { /* not supported */ } }
/** Add a notification for the family (or just me). Same `dedupe` key is only ever added once. */
export async function notify(fid: string, n: { kind: string; title: string; body?: string; link?: string; dedupe?: string; me?: string }) {
  await supabase.from('notifications').insert({ family_id: fid, user_id: n.me ?? null, kind: n.kind, title: n.title, body: n.body ?? null, link: n.link ?? null, dedupe: n.dedupe ?? null });
}
export function NotesBell({ fid, uid, go }: { fid: string; uid: string; go: (v: any) => void }) {
  const q = useNotes(fid, true); const { open } = useSheet(); const unread = (q.data || []).filter(n => !n.read_by.includes(uid)).length;
  return <button className="ib bell" onClick={e => open(<NotesPanel fid={fid} uid={uid} go={go} />, e.currentTarget)} aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}>
    <Icon n="bell" />{unread > 0 && <span className="badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}</button>;
}
function NotesPanel({ fid, uid, go }: { fid: string; uid: string; go: (v: any) => void }) {
  const q = useNotes(fid); const qc = useQueryClient(); const { close } = useSheet(); const [perm, setPerm] = useState(() => 'Notification' in window ? Notification.permission : 'unsupported');
  const seen = useRef(false);
  useEffect(() => { if (seen.current || !q.data?.length) return; seen.current = true;
    supabase.rpc('mark_notifications_read', { p_family: fid }).then(() => setTimeout(() => qc.setQueryData(['notifications', fid], (o: Note[] = []) => o.map(n => n.read_by.includes(uid) ? n : { ...n, read_by: [...n.read_by, uid] })), 1500)) }, [q.data]);
  // hiding is just for me; the rest of the family still sees it
  const hide = (ids: string[] | null) => { qc.setQueryData(['notifications', fid], (o: Note[] = []) => ids ? o.filter(n => !ids.includes(n.id)) : []); supabase.rpc('hide_notifications', { p_family: fid, p_ids: ids }) };
  const when = (t: string) => { const m = (Date.now() - new Date(t).getTime()) / 60000; return m < 1 ? 'Just now' : m < 60 ? Math.round(m) + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) };
  return <div className="notes"><div className="sh-top plain"><h2>Notifications</h2></div><div className="in">
    {perm === 'default' && <div className="allow"><p><b>Get pop-up alerts</b> on this phone or computer when product details are ready or something runs short.</p>
      <button className="btn p" onClick={async () => setPerm(await Notification.requestPermission())}><Icon n="bell" />Turn on pop-ups</button></div>}
    {!q.data?.length && <p className="note">Nothing yet. We'll tell you here when product details are ready, when the pantry is short for the week's menu, and more.</p>}
    {(q.data?.length || 0) > 1 && <div className="notebar"><button className="lnk" onClick={() => hide(null)}>Clear all</button></div>}
    <ul className="notelist">{(q.data || []).map(n => <li key={n.id} className={n.read_by.includes(uid) ? '' : 'new'}>
      <span className="ndot" aria-hidden="true" /><div><b>{n.title}</b>{n.body && <p>{n.body}</p>}<small>{when(n.created_at)}</small>
        {n.link && <button className="btn sm" onClick={() => { close(); go(n.link) }}>Open</button>}</div>
      <button className="ib nx" onClick={() => hide([n.id])} aria-label={'Hide: ' + n.title}><Icon n="x" /></button></li>)}</ul>
  </div></div>;
}
/** The in-app pop-up: slides down from the top for a few seconds. */
export function NotePopups({ go }: { go: (v: any) => void }) {
  const [n, setN] = useState<Note | null>(null); const t = useRef<any>(null); const toast = useToast();
  useEffect(() => { const f = (x: Note) => { setN(x); clearTimeout(t.current); t.current = setTimeout(() => setN(null), 6000) }; popSubs.add(f); return () => { popSubs.delete(f) } }, [toast]);
  if (!n) return null;
  return <div className="notepop" role="status" aria-live="polite"><Icon n="bell" /><div><b>{n.title}</b>{n.body && <p>{n.body}</p>}</div>
    {n.link && <button className="btn sm" onClick={() => { setN(null); go(n.link) }}>Open</button>}<button className="ib" aria-label="Dismiss" onClick={() => setN(null)}><Icon n="x" /></button></div>;
}
