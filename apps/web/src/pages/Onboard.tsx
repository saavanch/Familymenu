import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Art, Icon } from '../lib/ui';
import { dishArt } from '@family-menu/art';

export function Onboard({ onDone }: { onDone: (fid: string) => void }) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  const [name, setName] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('create_family', { p_name: name.trim(), p_timezone: tz, p_locale: 'en', p_referral: localStorage.getItem('familymenu.ref') });
    setBusy(false); if (error) return setErr(error.message); localStorage.removeItem('familymenu.ref'); onDone(data as string);
  }
  return <div className="center"><form className="auth" onSubmit={create}>
    <Art svg={dishArt({ name: 'Chicken biriyani', type: 'w', ing: [] } as any, 'float')} />
    <div><h1>Create your family</h1><p style={{ marginTop: 6 }}>You will be its primary admin. You can invite the rest of the family next. If someone invited you, open the link from their email instead.</p></div>
    <div className="f"><label htmlFor="fn">Family name</label><input id="fn" required maxLength={60} value={name} onChange={e => setName(e.target.value)} placeholder="The Nairs" /></div>
    <p className="note">Time zone: {tz}. Language: English.</p>
    <button className="btn p w" disabled={busy}><Icon n="plus" />{busy ? 'Creating…' : 'Create family'}</button>
    {err && <p className="err">{err}</p>}
    <button type="button" className="btn g w" onClick={() => supabase.auth.signOut()}>Sign out</button>
  </form></div>;
}
