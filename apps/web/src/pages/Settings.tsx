import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DAY_NAMES, portions } from '@family-menu/planner';
import { useApp } from '../App';
import { supabase, callFn } from '../lib/supabase';
import { discardDrafts } from '../lib/data';
import { Icon, useTheme, useStyle, useToast, useTextSize, TEXT_SIZES } from '../lib/ui';
import { WhoAmI } from './People';

export function SettingsView() {
  const app = useApp(); const { fd, fid, admin } = app; const toast = useToast(); const qc = useQueryClient(); const [theme, setTheme] = useTheme(); const [style, setStyle] = useStyle(); const [size, setSize] = useTextSize();
  const st = fd.settingsRow; const dis = !admin;
  async function upd(patch: any, msg = 'Settings saved. Draft weeks will regenerate.') {
    qc.setQueryData(['family', fid], (o: any) => o && { ...o, settingsRow: { ...o.settingsRow, ...patch } });
    const { error } = await supabase.from('family_settings').update(patch).eq('family_id', fid); if (error) return toast(error.message);
    await discardDrafts(fid); qc.invalidateQueries({ queryKey: ['family', fid] }); toast(msg);
  }
  async function diner(id: string | null, patch: any) {
    const { error } = id === null ? await supabase.from('diners').insert({ family_id: fid, label: 'New diner', age: 30, is_adult: true, portion_weight: .85, sort: fd.diners.length })
      : patch === null ? await supabase.from('diners').delete().eq('id', id) : await supabase.from('diners').update(patch).eq('id', id);
    if (error) return toast(error.message); await discardDrafts(fid); qc.invalidateQueries({ queryKey: ['family', fid] }); toast('Household updated');
  }
  const A = st.anchors as Record<string, number[]>;
  const anc = (k: string, d: number) => upd({ anchors: { ...A, [k]: A[k].includes(d) ? A[k].filter(x => x !== d) : [...A[k], d].sort() } });
  const stepper = (k: string, v: number, step: number, min: number, max: number) => <div className="step"><button className="ib" disabled={dis} aria-label="Less" onClick={() => upd({ [k]: Math.max(min, v - step) })}>−</button><b>{v}</b><button className="ib" disabled={dis} aria-label="More" onClick={() => upd({ [k]: Math.min(max, v + step) })}><Icon n="plus" /></button></div>;
  return <>
    <div className="ph"><div><h1>Settings</h1><p>{admin ? 'Changes apply to the whole family. Unsaved draft weeks regenerate with the new rules; saved weeks stay as they are.' : 'Only admins can change family settings. You can still change the look on this device.'}</p></div></div>
    <div className="set">
      <section className="card"><h2>Appearance</h2><p>Applies on this device. System follows your phone or computer setting.</p>
        <div className="seg" role="group" aria-label="Theme" style={{ justifySelf: 'start' }}>{[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => <button key={k} aria-pressed={theme === k} onClick={() => setTheme(k)}>{l}</button>)}</div>
        <p style={{ margin: '6px 0 0' }}>Text size</p>
        <div className="seg big" role="group" aria-label="Text size">{TEXT_SIZES.map(([k, l]) => <button key={k} aria-pressed={size === k} onClick={() => setSize(k)} style={{ fontSize: k === 'xl' ? 18 : k === 'large' ? 16 : 14 }}>{l}</button>)}</div>
        <p style={{ margin: '6px 0 0' }}>Style</p>
        <div className="style-pick" role="group" aria-label="Style">{[['clean', 'Clean', 'Simple type, quiet cards'], ['tactile', 'Tactile', 'Rounded type, ribbons and doodles'], ['feast', 'Feast', 'Bold orange, like a food app'], ['thali', 'Thali', 'Warm brass and banana-leaf tones']].map(([k, l, d]) => <button key={k} className={'sp sp-' + k} aria-pressed={style === k} onClick={() => setStyle(k)}><b>{l}</b><small>{d}</small></button>)}</div></section>
      {admin && <BudgetCard />}
      {admin && <section className="card"><h2>Family taste</h2>{fd.settingsRow?.taste?.summary ? <p>{fd.settingsRow.taste.summary}</p> : <p>Where you're from, food rules, cuisines, favourites and what the cook likes. Menus, swaps and the recipe list follow it.</p>}
        <div><button className="btn" onClick={() => app.go('setup' as any)}><Icon n="edit" />Change family taste</button></div></section>}
      <WhoAmI />
      <section className="card"><h2>Household portions</h2><p>Diners are the people who eat, not app users. Total: <b style={{ color: 'var(--ink)' }}>{portions(fd.settings).toFixed(2)}</b> adult portions.</p>
        <div className="diner"><span className="h">Who</span><span className="h">Age</span><span className="h">Portion</span><span /></div>
        {fd.diners.map(x => <div className="diner" key={x.id}>
          <input aria-label="Diner label" defaultValue={x.label} disabled={dis} maxLength={40} onBlur={e => e.target.value !== x.label && diner(x.id, { label: e.target.value })} />
          <input aria-label="Age" type="number" min={0} max={120} defaultValue={x.age} disabled={dis} onBlur={e => +e.target.value !== x.age && diner(x.id, { age: +e.target.value, is_adult: +e.target.value >= 18 })} />
          <input aria-label="Portion weight" type="number" step="0.05" min={0} max={2} defaultValue={x.portion_weight} disabled={dis} onBlur={e => +e.target.value !== +x.portion_weight && diner(x.id, { portion_weight: +e.target.value })} />
          <button className="ib" disabled={dis} aria-label="Remove diner" onClick={() => diner(x.id, null)}><Icon n="trash" /></button></div>)}
        <button className="btn" disabled={dis} onClick={() => diner(null, {})}><Icon n="plus" />Add a diner</button></section>
      <section className="card"><h2>Meal pattern</h2>
        <div className="sw2"><span><b>Monday is a rice day</b><br /><span className="note">Rice and roti days alternate</span></span><button className="switch" role="switch" aria-checked={st.start_rice} disabled={dis} onClick={() => upd({ start_rice: !st.start_rice })} aria-label="Monday is a rice day" /></div>
        <div className="f"><label htmlFor="ds">Dinner is lunch carried forward: <b style={{ color: 'var(--ink)' }}>{Math.round(st.dinner_share * 100)}%</b> of a lunch portion</label><input id="ds" type="range" min={0} max={1} step={.05} defaultValue={st.dinner_share} disabled={dis} onMouseUp={e => upd({ dinner_share: +(e.target as HTMLInputElement).value })} onTouchEnd={e => upd({ dinner_share: +(e.target as HTMLInputElement).value })} onKeyUp={e => upd({ dinner_share: +(e.target as HTMLInputElement).value })} /></div>
        <div className="sw2"><span><b>Treats per week</b><br /><span className="note">Fried and treat items</span></span>{stepper('treat_cap', st.treat_cap, 1, 0, 7)}</div>
        <div className="sw2"><span><b>Rotation window</b><br /><span className="note">Days before a dish feels new again</span></span>{stepper('recency_window_days', st.recency_window_days, 7, 7, 63)}</div></section>
      <section className="card"><h2>Fixed items</h2><p>Placed first every week and never rotated away. Tap days to choose.</p>
        {([['chicken', 'Chicken lunches'], ['paneer', 'Paneer lunches'], ['sprouts', 'Sprouts snacks']] as const).map(([k, l]) => <div className="anc" key={k}><span className="lb">{l} · {A[k].length} a week</span>
          <div className="dc">{['M', 'T', 'W', 'T', 'F', 'S'].map((x, d) => <button key={d} disabled={dis} aria-pressed={A[k].includes(d)} aria-label={DAY_NAMES[d]} onClick={() => anc(k, d)}>{x}</button>)}</div></div>)}</section>
      <section className="card"><h2>Daily targets</h2><p>Per adult portion. Estimates for balance checks, not medical advice.</p>
        <div className="two">{([['protein', 'Protein g'], ['carbs', 'Carbs g'], ['fibre', 'Fibre g']] as const).map(([k, l]) => <div className="f" key={k}><label htmlFor={'tg' + k}>{l}</label><input id={'tg' + k} type="number" min={1} defaultValue={st.targets[k]} disabled={dis} onBlur={e => +e.target.value !== st.targets[k] && upd({ targets: { ...st.targets, [k]: Math.max(1, +e.target.value) } })} /></div>)}</div></section>
      <Reminder />
      <Family />
      <Data />
    </div>
  </>;
}

function Reminder() {
  const { fd, fid, admin, uid } = useApp(); const toast = useToast(); const st = fd.settingsRow;
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY as string;
  async function enable() {
    try { if (!('serviceWorker' in navigator) || !('PushManager' in window)) return toast('Push is not available here. On iPhone, add the app to your Home Screen first.');
      const p = await Notification.requestPermission(); setPerm(p); if (p !== 'granted') return;
      const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
      const j = sub.toJSON(); const { error } = await supabase.from('push_subscriptions').upsert({ user_id: uid, family_id: fid, endpoint: j.endpoint, keys: j.keys }, { onConflict: 'endpoint' });
      if (error) throw error; toast('Saturday reminders are on for this device') } catch (e) { toast('Could not turn on reminders: ' + (e as Error).message) } }
  return <section className="card"><h2>Saturday reminder</h2><p>"Next week's menu is ready" at this time in {useApp().family.timezone}. If notifications are off, a banner shows when you open the app on Saturday.</p>
    <div className="f"><label htmlFor="rem">Reminder time</label><input id="rem" type="time" defaultValue={st.reminder.time} disabled={!admin} onBlur={async e => { const { error } = await supabase.from('family_settings').update({ reminder: { ...st.reminder, time: e.target.value } }).eq('family_id', fid); toast(error ? error.message : 'Reminder time saved') }} /></div>
    {key ? perm === 'granted' ? <p className="note">Notifications are allowed on this device.</p> : <button className="btn" onClick={enable}><Icon n="bell" />Notify me on this device</button> : <p className="note">Push is not set up yet: add a VAPID key to the app settings.</p>}
  </section>;
}
const b64 = (s: string) => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))) };

function Family() {
  const { fid, admin, uid, primary, family, role, preview, setPreview } = useApp(); const toast = useToast(); const qc = useQueryClient();
  const members = useQuery({ queryKey: ['members', fid], queryFn: async () => { const { data, error } = await supabase.from('memberships').select('user_id,role,profiles(email,display_name)').eq('family_id', fid); if (error) throw error; return data as any[] } });
  const invites = useQuery({ queryKey: ['invites', fid], enabled: admin, queryFn: async () => { const { data, error } = await supabase.from('invitations').select('id,email,role,expires_at,status').eq('family_id', fid).eq('status', 'pending').order('created_at', { ascending: false }); if (error) throw error; return data as any[] } });
  const [email, setEmail] = useState(''); const [irole, setIrole] = useState('user'); const [link, setLink] = useState(''); const [busy, setBusy] = useState(false);
  const reload = () => { qc.invalidateQueries({ queryKey: ['members', fid] }); qc.invalidateQueries({ queryKey: ['invites', fid] }) };
  async function invite(e: React.FormEvent, again?: { email: string; role: string }) {
    e.preventDefault(); setBusy(true); setLink('');
    try { const r = await callFn<{ link: string; emailed: boolean }>('invite', { family_id: fid, email: again?.email || email.trim(), role: again?.role || irole });
      setLink(r.link); setEmail(''); toast(r.emailed ? 'Invite sent' : 'Invite created. Share the link below.'); reload() } catch (er) { toast((er as Error).message) } finally { setBusy(false) } }
  const rpc = async (fn: string, args: any, msg: string) => { const { error } = await supabase.rpc(fn, args); if (error) return toast(error.message.replace(/^.*?: /, '')); toast(msg); reload() };
  const refLink = `${location.origin}${import.meta.env.BASE_URL}?ref=${family.referral_code}`;
  return <section className="card"><h2>Family and access</h2>
    <p>You are {role === 'admin' ? (primary ? 'the primary admin' : 'an admin') : 'a user'} in {family.name}. Users can lock, swap, suggest again, tick lists and add recipes. Admins also save weeks, change settings, manage the library and invite people.</p>
    <div>{(members.data || []).map(m => { const p = m.profiles || {}; const me = m.user_id === uid; const isPrimary = m.user_id === family.primary_admin_id;
      return <div className="member" key={m.user_id}><span className="avatar">{(p.display_name || p.email || '?')[0].toUpperCase()}</span>
        <span className="nm"><b>{p.display_name || p.email}</b>{me ? ' (you)' : ''}<br /><span className="note">{p.email}{isPrimary ? ' · primary admin' : ''}</span></span>
        {admin && !isPrimary ? <select aria-label="Role" value={m.role} onChange={e => rpc('set_member_role', { p_family: fid, p_user: m.user_id, p_role: e.target.value }, 'Role changed')}><option value="admin">Admin</option><option value="user">User</option></select> : <span className="chip">{m.role === 'admin' ? 'Admin' : 'User'}</span>}
        {admin && !isPrimary && !me && <button className="ib" aria-label="Remove member" onClick={() => rpc('remove_member', { p_family: fid, p_user: m.user_id }, 'Member removed')}><Icon n="trash" /></button>}
        {primary && !me && m.role === 'admin' && <button className="btn g" onClick={() => rpc('transfer_primary', { p_family: fid, p_user: m.user_id }, 'Primary admin transferred')}>Make primary</button>}
      </div> })}</div>
    {admin && <form onSubmit={invite} style={{ display: 'grid', gap: 10 }}>
      <div className="two"><div className="f"><label htmlFor="iem">Invite by email</label><input id="iem" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" /></div>
        <div className="f"><label htmlFor="irl">Role</label><select id="irl" value={irole} onChange={e => setIrole(e.target.value)}><option value="user">User</option><option value="admin">Admin</option></select></div></div>
      <button className="btn p" disabled={busy}><Icon n="mail" />{busy ? 'Sending…' : 'Send invite'}</button>
      {link && <><p className="note">The link works for 7 days and only for that email address.</p><div className="link">{link}</div><button type="button" className="btn" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copied'))}><Icon n="copy" />Copy link</button></>}
    </form>}
    {admin && !!invites.data?.length && <div><span className="lb" style={{ fontWeight: 700, color: 'var(--mute)', fontSize: 14 }}>Pending invites</span>{invites.data.map(i => <div className="member" key={i.id}>
      <span className="nm">{i.email}<br /><span className="note">{i.role === 'admin' ? 'Admin' : 'User'} · expires {new Date(i.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></span>
      <button className="btn g" onClick={e => invite(e as any, i)}>Resend</button><button className="ib" aria-label="Revoke invite" onClick={() => rpc('revoke_invite', { p_invite: i.id }, 'Invite revoked')}><Icon n="x" /></button></div>)}</div>}
    <div className="lock-note">Another household? Share this link. They get their own separate family, and you get no access to their data.<div className="link" style={{ marginTop: 8 }}>{refLink}</div></div>
    {role === 'admin' && <div className="sw2"><span><b>Preview as a User</b><br /><span className="note">See what family members without admin rights see</span></span><button className="switch" role="switch" aria-checked={preview} onClick={() => setPreview(!preview)} aria-label="Preview as a User" /></div>}
  </section>;
}

function Data() {
  const { fid, admin, family, memberships, switchFamily } = useApp(); const toast = useToast(); const [confirm, setConfirm] = useState(''); const [busy, setBusy] = useState(false);
  const download = (name: string, data: unknown) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) };
  async function exp(fn: string, args: any, name: string) { const { data, error } = await supabase.rpc(fn, args); if (error) return toast(error.message); download(name, data); toast('Downloaded') }
  async function delFamily() { if (confirm !== family.name) return toast('Type the family name to confirm'); setBusy(true); const { error } = await supabase.rpc('delete_family', { p_family: fid }); setBusy(false); if (error) return toast(error.message);
    const next = memberships.find(m => m.family_id !== fid); localStorage.removeItem('familymenu.family'); next ? switchFamily(next.family_id) : location.reload() }
  async function delMe() { const { data } = await supabase.rpc('account_delete_blockers'); if ((data as any[])?.length) return toast('First transfer or delete: ' + (data as any[]).join(', '));
    if (confirm !== 'DELETE') return toast('Type DELETE to confirm'); try { await callFn('delete-account', {}); await supabase.auth.signOut(); location.reload() } catch (e) { toast((e as Error).message) } }
  return <section className="card"><h2>Your data</h2><p>Download a copy of your data or delete it. Deleting cannot be undone.</p>
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
      {admin && <button className="btn" onClick={() => exp('export_family', { p_family: fid }, 'family-menu-family.json')}><Icon n="download" />Export family data</button>}
      <button className="btn" onClick={() => exp('export_me', {}, 'family-menu-me.json')}><Icon n="download" />Export my data</button>
      <button className="btn g" onClick={() => supabase.auth.signOut().then(() => location.reload())}>Sign out</button></div>
    <div className="f"><label htmlFor="cf">To delete, type {admin ? `the family name (${family.name}) or ` : ''}DELETE for your account</label><input id="cf" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" /></div>
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{admin && <button className="btn g" style={{ color: 'var(--bad)' }} disabled={busy} onClick={delFamily}><Icon n="trash" />Delete this family</button>}
      <button className="btn g" style={{ color: 'var(--bad)' }} onClick={delMe}><Icon n="trash" />Delete my account</button></div>
  </section>;
}

/** Weekly food budget: menus are planned to stay within it. */
function BudgetCard() {
  const { fd, fid } = useApp(); const qc = useQueryClient(); const toast = useToast(); const [v, setV] = useState(fd.settingsRow?.budget_week ? String(fd.settingsRow.budget_week) : '');
  async function save(e: React.FormEvent) { e.preventDefault(); const n = +v; const { error } = await supabase.from('family_settings').update({ budget_week: n > 0 ? n : null }).eq('family_id', fid);
    if (error) return toast('Could not save: ' + error.message); await supabase.rpc('discard_drafts', { p_family: fid }); qc.invalidateQueries({ queryKey: ['family', fid] }); toast(n > 0 ? `Budget set to ₹${n.toLocaleString('en-IN')} a week. New menus will stay within it.` : 'Budget removed') }
  return <section className="card"><h2>Weekly food budget</h2>
    <p>Menus are planned to stay within this amount. Costs use what you paid on scanned bills, and typical local prices for everything else.</p>
    <form onSubmit={save} className="custom-row"><span className="rs">₹</span><label className="pq"><input type="number" min="0" step="100" inputMode="numeric" placeholder="No limit" value={v} onChange={e => setV(e.target.value)} aria-label="Weekly food budget in rupees" /></label>
      <button className="btn p">Save</button>{fd.settingsRow?.budget_week && <button type="button" className="lnk" onClick={() => setV('')}>No limit</button>}</form></section>;
}
