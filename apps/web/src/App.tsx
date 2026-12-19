import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { planningWeek } from '@family-menu/planner';
import { supabase } from './lib/supabase';
import { NotesBell, NotePopups } from './lib/extras';
import { seedMine, useFamily, useSyncState, type FamilyData, type Membership } from './lib/data';
import { supabase as sb } from './lib/supabase';
import { Icon, Ready, SheetProvider, useToast } from './lib/ui';
import { SignIn } from './pages/SignIn';
import { Setup } from './pages/Setup';
import { WeekView } from './pages/Week';
import { ShopView } from './pages/Shop';
import { PrepView } from './pages/Prep';
import { LibraryView } from './pages/Library';
import { SettingsView } from './pages/Settings';
import { PantryView } from './pages/Pantry';
import { AdminView } from './pages/Admin';
import { BudgetView } from './pages/Budget';

export interface Ctx { session: Session; uid: string; fid: string; family: Membership['families']; role: 'admin' | 'user'; admin: boolean; primary: boolean; fd: FamilyData;
  ws: string; setWs: (w: string) => void; go: (v: View) => void; memberships: Membership[]; switchFamily: (id: string) => void; preview: boolean; setPreview: (b: boolean) => void }
const AppCtx = createContext<Ctx>(null as any);
export const useApp = () => useContext(AppCtx);
export type View = 'week' | 'shop' | 'pantry' | 'prep' | 'library' | 'settings' | 'admin' | 'setup' | 'budget';
/** Bottom bar: the five things a family does every week. Settings and Admin live in the profile menu (top right). */
const TABS: [View, string, string][] = [['week', 'Week', 'cal'], ['shop', 'Shopping', 'cart'], ['pantry', 'Pantry', 'box'], ['library', 'Recipes', 'book'], ['prep', 'Prep', 'prep']];

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    const p = new URLSearchParams(location.search);
    if (p.get('token') && location.pathname.includes('/invite')) sessionStorage.setItem('familymenu.invite', p.get('token')!);
    if (p.get('ref')) localStorage.setItem('familymenu.ref', p.get('ref')!);
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return null;
  if (!session) return <><Ready /><SignIn /></>;
  return <Signed session={session} />;
}

function Signed({ session }: { session: Session }) {
  const toast = useToast(); const qc = useQueryClient(); const uid = session.user.id;
  const mq = useQuery({ queryKey: ['memberships', uid], queryFn: async () => {
    const { data, error } = await supabase.from('memberships').select('family_id,role,families(*)').eq('user_id', uid).eq('status', 'active'); if (error) throw error; return data as unknown as Membership[] } });
  const [fid, setFid] = useState<string | null>(() => localStorage.getItem('familymenu.family'));
  // accept a pending invite once signed in
  useEffect(() => {
    const t = sessionStorage.getItem('familymenu.invite'); if (!t) return; sessionStorage.removeItem('familymenu.invite');
    supabase.rpc('accept_invite', { p_token: t }).then(({ data, error }) => {
      history.replaceState(null, '', import.meta.env.BASE_URL);
      if (error) toast(error.message.replace(/^.*?: /, '')); else { localStorage.setItem('familymenu.family', data as string); setFid(data as string); qc.invalidateQueries({ queryKey: ['memberships', uid] }); toast('You have joined the family') }
    });
  }, []);
  const ms = mq.data || [];
  const active = ms.find(m => m.family_id === fid) || ms[0];
  if (mq.isLoading) return null;
  if (!active) return <><Ready /><Setup onDone={id => { localStorage.setItem('familymenu.family', id); setFid(id); qc.invalidateQueries({ queryKey: ['memberships', uid] }) }} /></>;
  return <FamilyShell key={active.family_id} session={session} m={active} memberships={ms} switchFamily={id => { localStorage.setItem('familymenu.family', id); setFid(id) }} />;
}

function FamilyShell({ session, m, memberships, switchFamily }: { session: Session; m: Membership; memberships: Membership[]; switchFamily: (id: string) => void }) {
  const fq = useFamily(m.family_id); const sync = useSyncState(); const qc2 = useQueryClient();
  const [view, setView] = useState<View>(() => (location.hash.slice(1) as View) || 'week');
  const [ws, setWs] = useState(planningWeek()); const [preview, setPreview] = useState(false);
  useEffect(() => { const h = () => setView((location.hash.slice(1) as View) || 'week'); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h) }, []);
  // first time after setup (or after redoing it): build My recipes, then plan from it
  const seeding = useRef(false);
  useEffect(() => { const fd = fq.data; if (!fd || m.role !== 'admin' || !fd.settingsRow?.onboarded || fd.settingsRow?.curated || seeding.current) return; seeding.current = true;
    seedMine(fd, m.family_id).then(() => sb.rpc('discard_drafts', { p_family: m.family_id })).then(() => qc2.invalidateQueries({ queryKey: ['family', m.family_id] })).catch(() => { }).finally(() => { seeding.current = false }) }, [fq.data]);
  // the Shopping tab bounces when something is added to the list from elsewhere
  const [bump, setBump] = useState(0); useEffect(() => { let t: any; const f = () => { setBump(b => b + 1); clearTimeout(t); t = setTimeout(() => setBump(0), 900) }; addEventListener('fm-cart', f); return () => removeEventListener('fm-cart', f) }, []);
  const go = (v: View) => { location.hash = v === 'week' ? '' : v; setView(v); scrollTo({ top: 0, behavior: 'smooth' }) };
  const admin = m.role === 'admin' && !preview; const showSetup = (admin && !!fq.data && !fq.data.settingsRow?.onboarded) || view === 'setup'; const primary = m.families.primary_admin_id === session.user.id;
  const ctx = useMemo(() => fq.data ? { session, uid: session.user.id, fid: m.family_id, family: m.families, role: m.role, admin, primary, fd: fq.data, ws, setWs, go, memberships, switchFamily, preview, setPreview } : null,
    [fq.data, ws, admin, preview, memberships]);
  return <AppCtx.Provider value={ctx as Ctx}><SheetProvider>
    <header className="top"><div>
      <div className="brand"><span className="logo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 11h16a8 8 0 0 1-16 0z" /><path d="M8 7c0-1.5 1-2 1-3.5M12 7c0-1.5 1-2 1-3.5M16 7c0-1.5 1-2 1-3.5" /></svg></span>
        {memberships.length > 1 ? <select className="famsw" aria-label="Active family" value={m.family_id} onChange={e => switchFamily(e.target.value)}>{memberships.map(x => <option key={x.family_id} value={x.family_id}>{x.families.name}</option>)}</select> : <span>{m.families.name}</span>}</div>
      <span className={'pill' + (sync === 'Offline' ? ' off' : sync === 'Saving' ? ' saving' : '')}><i /><span>{sync}</span></span>
      {ctx && !showSetup && <NotesBell fid={m.family_id} uid={session.user.id} go={go} />}
      <ProfileMenu name={session.user.user_metadata?.full_name || session.user.email || ''} email={session.user.email || ''} role={preview ? 'Previewing as User' : admin ? (primary ? 'Primary admin' : 'Admin') : 'User'} superAdmin={!!fq.data?.superAdmin} current={view} go={go} />
    </div></header>
    <main>{!ctx ? (fq.error ? <><Ready /><p className="note">Could not load your family. {String((fq.error as any).message || '')}</p></> : null) :
      showSetup ? <Setup fid={m.family_id} initialName={m.families.name} onDone={() => { qc2.invalidateQueries({ queryKey: ['family', m.family_id] }); go('week') }} onCancel={fq.data?.settingsRow?.onboarded ? () => go('settings') : undefined} /> :
      <><Ready /><div className="view enter" key={view}>
        {view === 'week' ? <WeekView /> : view === 'shop' ? <ShopView /> : view === 'pantry' ? <PantryView /> : view === 'prep' ? <PrepView /> : view === 'library' ? <LibraryView /> : view === 'admin' ? <AdminView /> : view === 'budget' ? <BudgetView /> : <SettingsView />}
      </div></>}</main>
    {ctx && <NotePopups go={go} />}
    {!showSetup && <nav className="tabs" aria-label="Sections">{TABS.map(([k, l, i]) => <button key={k} onClick={() => go(k)} aria-current={view === k ? 'page' : undefined} className={k === 'shop' && bump ? 'bump' : undefined}><Icon n={i} /><span>{l}</span>{k === 'shop' && bump > 0 && <b className="plus1" key={bump}>+1</b>}</button>)}</nav>}
  </SheetProvider></AppCtx.Provider>;
}

function ProfileMenu({ name, email, role, superAdmin, current, go }: { name: string; email: string; role: string; superAdmin: boolean; current: View; go: (v: View) => void }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) };
    addEventListener('pointerdown', f); addEventListener('keydown', k); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', k) } }, [open]);
  const pick = (v: View) => { setOpen(false); go(v) };
  return <div className="pmenu" ref={ref}>
    <button className={'avatar' + (current === 'settings' || current === 'admin' ? ' on' : '')} aria-haspopup="menu" aria-expanded={open} aria-label="Profile and settings" onClick={() => setOpen(o => !o)}>{(name || email || '?').trim()[0]?.toUpperCase()}</button>
    {open && <div className="pm-pop" role="menu">
      <div className="pm-who"><b>{name || email}</b><small>{email}</small><span className="pill">{role}</span></div>
      <button role="menuitem" onClick={() => pick('settings')}><Icon n="gear" />Settings</button>
      {superAdmin && <button role="menuitem" onClick={() => pick('admin')}><Icon n="shield" />Super Admin</button>}
      <button role="menuitem" onClick={() => supabase.auth.signOut()}><Icon n="undo" />Sign out</button>
    </div>}
  </div>;
}
