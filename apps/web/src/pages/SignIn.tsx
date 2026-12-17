import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Art, Icon } from '../lib/ui';
import { dishArt } from '@family-menu/art';
const APP = location.origin + import.meta.env.BASE_URL;

export function SignIn() {
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const invited = !!sessionStorage.getItem('familymenu.invite');
  async function magic(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: APP } });
    setBusy(false); if (error) setErr(error.message); else setSent(true);
  }
  const google = () => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: APP } });
  return <div className="center"><div className="auth">
    <Art svg={dishArt({ name: 'Butter chicken', type: 'w', ing: [{ n: 'chicken' }] } as any, 'float')} />
    <div><h1>Family Menu</h1><p style={{ marginTop: 6 }}>{invited ? 'Sign in to join the family that invited you.' : 'A ready menu every Saturday, one shopping list and a Sunday prep plan for the whole family.'}</p></div>
    {sent ? <div className="lock-note"><b>Check your email.</b> We sent a sign-in link to {email}. Open it on this device.</div> :
      <form onSubmit={magic} style={{ display: 'grid', gap: 12 }}>
        <div className="f"><label htmlFor="em">Email</label><input id="em" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></div>
        <button className="btn p w" disabled={busy}><Icon n="mail" />{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
        {err && <p className="err">{err}</p>}
      </form>}
    <div className="or">or</div>
    <button className="btn w" onClick={google}><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.6z" /><path fill="#34A853" d="M12 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10 10 0 0 0 12 22z" /><path fill="#FBBC05" d="M6.2 13.6a6 6 0 0 1 0-3.8V7.1H2.7a10 10 0 0 0 0 9z" /><path fill="#EA4335" d="M12 6c1.5 0 2.9.5 4 1.5l3-3A10 10 0 0 0 2.7 7.1l3.5 2.7C7 7.8 9.3 6 12 6z" /></svg>Continue with Google</button>
    <p className="note">Your family's data stays private to your family.</p>
  </div></div>;
}
