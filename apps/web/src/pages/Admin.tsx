import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApp } from '../App';
import { supabase } from '../lib/supabase';
import { dishPic } from '../lib/pic';
import { Art, Icon, col, useToast } from '../lib/ui';
import { TYPE } from './Library';

const FLAGN: Record<string, string> = { recipe_llm_fill: 'Fill a recipe from pasted text', community: 'Community sharing' };
const ago = (s: string | null) => { if (!s) return 'never'; const d = Math.round((Date.now() - new Date(s).getTime()) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago' };

/** Super Admin: platform numbers, recipe approvals, families and feature switches. */
export function AdminView() {
  const { fd } = useApp(); const toast = useToast(); const qc = useQueryClient(); const [note, setNote] = useState<Record<string, string>>({});
  const stats = useQuery({ queryKey: ['sa', 'stats'], queryFn: async () => { const { data, error } = await supabase.rpc('platform_stats'); if (error) throw error; return data as Record<string, number> } });
  const pending = useQuery({ queryKey: ['sa', 'pending'], queryFn: async () => { const { data, error } = await supabase.from('dishes').select('*').eq('submission_status', 'pending').order('submitted_at'); if (error) throw error; return data as any[] } });
  const fams = useQuery({ queryKey: ['sa', 'families'], queryFn: async () => { const { data, error } = await supabase.rpc('platform_families'); if (error) throw error; return data as any[] } });
  const flags = useQuery({ queryKey: ['sa', 'flags'], queryFn: async () => { const { data, error } = await supabase.from('feature_flags').select('key,value').eq('scope', 'platform'); if (error) throw error; return data as any[] } });
  if (!fd.superAdmin) return <div className="empty">This page is for the Super Admin only.</div>;

  async function review(id: string, ok: boolean) {
    const { error } = await supabase.rpc('review_dish', { p_dish: id, p_approve: ok, p_note: note[id] || null });
    if (error) return toast(error.message.replace(/^.*?: /, ''));
    toast(ok ? 'Approved. It is now in every family\'s library.' : 'Sent back with your note');
    qc.invalidateQueries({ queryKey: ['sa'] }); qc.invalidateQueries({ queryKey: ['family'] });
  }
  async function flag(key: string, value: boolean) {
    const { error } = await supabase.from('feature_flags').upsert({ key, scope: 'platform', family_id: null, value }, { onConflict: 'key,scope,family_id' });
    if (error) return toast(error.message); qc.invalidateQueries({ queryKey: ['sa', 'flags'] }); qc.invalidateQueries({ queryKey: ['family'] });
  }
  const s = stats.data || {}; const fv = Object.fromEntries((flags.data || []).map(f => [f.key, f.value]));
  return <>
    <div className="ph"><div><h1>Super Admin</h1><p>Everything across all families. Family menus and private data stay private; you see counts, not contents.</p></div></div>
    <div className="glance">{([['families', 'families'], ['users', 'people signed up'], ['weeks_saved', 'weeks saved'], ['global_dishes', 'library recipes'], ['photos_ready', 'with photos'], ['pending_recipes', 'waiting for approval']] as const).map(([k, l], i) =>
      <div key={k} className={'gl' + (k === 'pending_recipes' && s[k] ? ' warn' : '')} style={{ ['--i' as any]: i }}><b>{s[k] ?? '…'}</b><span>{l}</span></div>)}</div>

    <section className="card"><h2>Recipes waiting for approval</h2>
      {pending.isLoading ? <p>Loading…</p> : !pending.data?.length ? <p>Nothing waiting. Families can send their own recipes from the recipe page.</p> :
        pending.data.map(r => <div key={r.id} className="review" style={col(r.type)}>
          <div className="rv-art"><Art svg={dishPic({ ...r, ing: r.ingredients || [], photo: r.photo_url } as any)} /></div>
          <div className="rv-body"><span className="ty">{TYPE[r.type]}{r.cuisine ? ' · ' + r.cuisine : ''} · sent {ago(r.submitted_at)}</span><h3>{r.name}</h3>
            <p className="note" style={{ margin: '4px 0' }}>{(r.ingredients || []).map((i: any) => `${i.n} ${i.q}${i.u}`).join(', ') || 'No ingredients'}</p>
            {!!r.steps?.length && <details><summary>Method ({r.steps.length} steps)</summary><ol className="steps">{r.steps.map((t: string, i: number) => <li key={i}><span>{t}</span></li>)}</ol></details>}
            <input className="rv-note" placeholder="Note to the family (optional)" value={note[r.id] || ''} onChange={e => setNote({ ...note, [r.id]: e.target.value })} maxLength={200} />
            <div className="sh-acts"><button className="btn p" onClick={() => review(r.id, true)}><Icon n="check" />Approve</button><button className="btn" onClick={() => review(r.id, false)}><Icon n="x" />Send back</button></div></div>
        </div>)}</section>

    <section className="card"><h2>Feature switches</h2><p>Turn features on for every family.</p>
      <div className="toggles">{(flags.data || []).map(({ key: k }) =>
        <button key={k} type="button" aria-pressed={fv[k] === true} onClick={() => flag(k, fv[k] !== true)}>{FLAGN[k] || k}</button>)}</div></section>

    <section className="card"><h2>Families</h2>
      {fams.isLoading ? <p>Loading…</p> : <div className="tbl" role="table">{(fams.data || []).map(f => <div key={f.id} role="row" className="tr2"><b role="cell">{f.name}</b><span role="cell">{f.members} member{f.members === 1 ? '' : 's'}</span><span role="cell">joined {ago(f.created_at)}</span><span role="cell">last menu {f.last_week || 'none yet'}</span></div>)}</div>}</section>
  </>;
}
