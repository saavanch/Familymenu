import { DIET_RANK, dishLevel, type Diet } from '@family-menu/planner';
import { useEffect, useMemo, useState } from 'react';
import { supabase, callFn } from '../lib/supabase';
import { dishPic } from '../lib/pic';
import { Art, Icon, Ready, useToast } from '../lib/ui';
import { TYPE } from './Library';

/* Step-by-step family setup. The person setting up (usually the one who plans or cooks) answers for the family;
   other admins can redo it later from Settings. Answers are saved as family_settings.profile and ranked by the taste model. */

export interface Profile { state: string; states: string[]; place: string; cook: string; diet: Diet; meats: string[]; noOnionGarlic: boolean;
  cuisines: string[]; familyFavs: string[]; cookUsual: string[]; cookLikes: string[]; cookAvoid: string[] }
interface Person { label: string; age: number; w: number; diet: Diet }
const DIETS: [Diet, string][] = [['vegan', 'Vegan'], ['veg', 'Veg'], ['egg', 'Veg + eggs'], ['nonveg', 'Non-veg']];
/** The family list keeps every dish at least one person can eat; the planner adds a second dish for the others. */
const loosest = (ps: Person[]): Diet => ps.reduce<Diet>((a, x) => DIET_RANK[x.diet] > DIET_RANK[a] ? x.diet : a, 'vegan');
type LibDish = { id: string; name: string; type: string; cuisine: string; region: string; tags: string[]; photo: string | null; ing: { n: string }[] };

const STATES = ['Kerala', 'Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Telangana', 'Maharashtra', 'Goa', 'Gujarat', 'Rajasthan', 'Punjab', 'Haryana', 'Delhi', 'Uttar Pradesh', 'Uttarakhand', 'Himachal Pradesh',
  'Jammu and Kashmir', 'Bihar', 'Jharkhand', 'West Bengal', 'Odisha', 'Assam', 'Northeast (other)', 'Madhya Pradesh', 'Chhattisgarh', 'Outside India'];
const STATE_CUISINES: Record<string, string[]> = {
  Kerala: ['Kerala', 'South Indian'], Karnataka: ['Karnataka', 'Udupi', 'Mangalorean', 'South Indian'], 'Tamil Nadu': ['Tamil', 'Chettinad', 'South Indian'],
  'Andhra Pradesh': ['Andhra', 'South Indian'], Telangana: ['Hyderabadi', 'Andhra'], Maharashtra: ['Maharashtrian', 'Malvani', 'Street food'], Goa: ['Goan'], Gujarat: ['Gujarati'],
  Rajasthan: ['Rajasthani', 'North Indian'], Punjab: ['Punjabi', 'North Indian'], Haryana: ['Punjabi', 'North Indian'], Delhi: ['North Indian', 'Punjabi', 'Mughlai', 'Street food'],
  'Uttar Pradesh': ['North Indian', 'Awadhi'], Uttarakhand: ['North Indian'], 'Himachal Pradesh': ['North Indian', 'Punjabi'], 'Jammu and Kashmir': ['Kashmiri', 'North Indian'],
  Bihar: ['Bihari', 'North Indian'], Jharkhand: ['Bihari', 'North Indian'], 'West Bengal': ['Bengali'], Odisha: ['Odia', 'Bengali'], Assam: ['Assamese', 'Northeast'],
  'Northeast (other)': ['Northeast', 'Manipuri', 'Naga'], 'Madhya Pradesh': ['North Indian'], Chhattisgarh: ['North Indian'], 'Outside India': ['Continental', 'Italian'] };
const MEATS = [['chicken', 'Chicken'], ['fish', 'Fish & seafood'], ['mutton', 'Mutton'], ['pork', 'Pork'], ['beef', 'Beef']];
const weightFor = (age: number) => age >= 18 ? 1 : age >= 13 ? .85 : age >= 8 ? .7 : age >= 4 ? .5 : .3;
const STEPS = ['Family', 'Where from', 'People', 'Food rules', 'Cuisines', 'Favourites', 'The cook', 'Ready'];

export function Setup({ fid, initialName, onDone, onCancel }: { fid?: string; initialName?: string; onDone: (fid: string) => void; onCancel?: () => void }) {
  const toast = useToast(); const [step, setStep] = useState(0); const [busy, setBusy] = useState(false); const [lib, setLib] = useState<LibDish[]>([]);
  const [name, setName] = useState(initialName || '');
  const [people, setPeople] = useState<Person[]>([{ label: 'Me', age: 35, w: 1, diet: 'nonveg' }]);
  const [budget, setBudget] = useState('');
  const [p, setP] = useState<Profile>({ state: '', states: [], place: '', cook: '0', diet: 'nonveg', meats: ['chicken', 'fish', 'mutton'], noOnionGarlic: false, cuisines: [], familyFavs: [], cookUsual: [], cookLikes: [], cookAvoid: [] });
  const set = (patch: Partial<Profile>) => setP(o => ({ ...o, ...patch }));

  useEffect(() => { supabase.from('dishes').select('id,name,type,cuisine,region,tags,photo_url,ingredients').eq('scope', 'global').then(({ data }) =>
    setLib(((data || []) as any[]).map(d => ({ id: d.id, name: d.name, type: d.type, cuisine: d.cuisine, region: d.region, tags: d.tags || [], photo: d.photo_url, ing: d.ingredients || [] })))) }, []);
  // an existing family: start from what is already saved
  useEffect(() => { if (!fid) return; Promise.all([supabase.from('family_settings').select('profile,budget_week').eq('family_id', fid).single(), supabase.from('diners').select('label,age,portion_weight,diet').eq('family_id', fid).order('sort')])
    .then(([s, d]) => { if ((s.data as any)?.budget_week) setBudget(String((s.data as any).budget_week)); if (s.data?.profile?.diet) setP(o => { const n = { ...o, ...s.data!.profile }; if (!n.states?.length && n.state) n.states = [n.state]; return n }); if (d.data?.length) setPeople(d.data.map((x: any) => ({ label: x.label, age: x.age, w: +x.portion_weight, diet: x.diet || s.data?.profile?.diet || 'nonveg' }))) }) }, [fid]);

  const allCuisines = useMemo(() => [...new Set(lib.map(d => d.cuisine).filter(Boolean))].sort(), [lib]);
  const dietOk = (d: LibDish) => { const t = d.name + ' ' + d.ing.map(i => i.n).join(' ');
    const meat = /chicken|mutton|lamb|keema|pork|beef|fish|prawn|crab|duck|ilish|meen|machh/i.test(t) || d.tags.includes('ck') || d.tags.includes('fi');
    const egg = d.tags.includes('eg') || /\begg/i.test(t); const dt = loosest(people); return dt === 'vegan' ? dishLevel(d as any) === 0 : dt === 'veg' ? !meat && !egg : dt === 'egg' ? !meat : true };
  const choices = useMemo(() => lib.filter(d => ['b', 'l', 'w', 's', 'sd', 'r'].includes(d.type) && dietOk(d) && (!p.cuisines.length || p.cuisines.includes(d.cuisine))), [lib, p.cuisines, people]);

  const valid = [name.trim().length > 0, p.states.length > 0, people.length > 0 && people.every(x => x.label.trim()), true, p.cuisines.length > 0, p.familyFavs.length >= 3, true, true][step];
  const next = () => { if (step === 1 && !p.cuisines.length) { const c = [...new Set(p.states.flatMap(x => STATE_CUISINES[x] || []))]; set({ cuisines: c.length ? c : ['North Indian', 'South Indian'] }) } setStep(s => Math.min(STEPS.length - 1, s + 1)); scrollTo({ top: 0 }) };

  async function finish() {
    setBusy(true);
    try {
      let id = fid;
      if (!id) { const { data, error } = await supabase.rpc('create_family', { p_name: name.trim(), p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata', p_locale: 'en-IN', p_referral: localStorage.getItem('familymenu.ref') }); if (error) throw error; id = data as string }
      else await supabase.from('families').update({ name: name.trim() }).eq('id', id);
      // people who eat
      const { data: old } = await supabase.from('diners').select('id').eq('family_id', id!).order('sort');
      for (let i = 0; i < people.length; i++) { const x = people[i]; const row = { label: x.label.trim().slice(0, 40), age: x.age, is_adult: x.age >= 18, portion_weight: x.w, sort: i, diet: x.diet };
        const { error } = old?.[i] ? await supabase.from('diners').update(row).eq('id', old[i].id) : await supabase.from('diners').insert({ ...row, family_id: id }); if (error) throw error }
      for (const o of (old || []).slice(people.length)) await supabase.from('diners').delete().eq('id', o.id);
      const diet = loosest(people); const anchors = diet === 'veg' || diet === 'vegan' ? { chicken: [], paneer: [1, 3], sprouts: [1, 3, 4] } : diet === 'egg' || !p.meats.includes('chicken') ? { chicken: [], paneer: [1, 3], sprouts: [1, 3, 4] } : undefined;
      const { error: se } = await supabase.from('family_settings').update({ profile: { ...p, diet, cook: people[+p.cook]?.label ?? p.cook }, budget_week: +budget > 0 ? +budget : null, onboarded: true, curated: false, ...(anchors ? { anchors } : {}) }).eq('family_id', id!);
      if (se) throw se;
      await supabase.rpc('discard_drafts', { p_family: id });
      try { await callFn('taste', { family_id: id }) } catch { toast('Saved. Taste ranking will finish later.') }
      onDone(id!);
    } catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }

  return <div className="setup"><Ready />
    <div className="su-head"><div className="su-bar"><i style={{ width: ((step + 1) / STEPS.length * 100) + '%' }} /></div><span>Step {step + 1} of {STEPS.length} · {STEPS[step]}</span></div>
    <div className="su-card card" key={step}>
      {step === 0 && <><h1>Let's set up your family menu</h1><p>A few questions so every weekly menu fits your family, and your cook. Takes about three minutes.</p>
        <div className="f"><label htmlFor="su-n">Family name</label><input id="su-n" autoFocus maxLength={60} placeholder="The Nairs" value={name} onChange={e => setName(e.target.value)} /></div></>}
      {step === 1 && <><h1>Where is your family from?</h1><p>Pick every state your family's food comes from: say, one for each partner, or where you live now. Menus mix food from all of them, and you can still pick any cuisine next.</p>
        {p.states.length > 0 && <p className="pickcount">{p.states.join(' + ')}</p>}
        <div className="statechips">{STATES.map(s => <button key={s} aria-pressed={p.states.includes(s)} onClick={() => { const st = p.states.includes(s) ? p.states.filter(x => x !== s) : [...p.states, s].slice(-4); set({ states: st, state: st[0] || '', cuisines: [] }) }}>{s}</button>)}</div>
        <div className="f"><label htmlFor="su-pl">Town or community (optional)</label><input id="su-pl" maxLength={60} placeholder="e.g. Thalassery, Udupi, Lucknow" value={p.place} onChange={e => set({ place: e.target.value })} /></div></>}
      {step === 2 && <><h1>Who eats at home?</h1><p>Ages set portion sizes. Add everyone who eats the family meals.</p>
        {people.map((x, i) => <div key={i} className="person"><input aria-label="Name" maxLength={40} value={x.label} onChange={e => setPeople(ps => ps.map((y, j) => j === i ? { ...y, label: e.target.value } : y))} placeholder="Name" />
          <label className="pq"><input aria-label="Age" type="number" min={0} max={110} value={x.age} onChange={e => setPeople(ps => ps.map((y, j) => j === i ? { ...y, age: +e.target.value, w: weightFor(+e.target.value) } : y))} /><span>yrs</span></label>
          <button className="ib" aria-label="Remove" onClick={() => setPeople(ps => ps.filter((_, j) => j !== i))} disabled={people.length === 1}><Icon n="trash" /></button></div>)}
        <button className="btn" onClick={() => setPeople(ps => [...ps, { label: '', age: 30, w: 1, diet: ps[ps.length - 1]?.diet || 'nonveg' }])}><Icon n="plus" />Add a person</button>
        <div className="f"><span className="lb">Who does most of the cooking?</span><div className="toggles">{people.map((x, i) => <button key={i} aria-pressed={p.cook === String(i)} onClick={() => set({ cook: String(i) })}>{x.label || 'Person ' + (i + 1)}</button>)}
          <button aria-pressed={p.cook === 'shared'} onClick={() => set({ cook: 'shared' })}>We share</button><button aria-pressed={p.cook === 'helper'} onClick={() => set({ cook: 'helper' })}>A cook / helper</button></div></div></>}
      {step === 3 && <><h1>What does each person eat?</h1><p>People can follow different food rules. When a meal doesn't suit someone, the plan adds a second dish for them, and the shopping list splits the amounts.</p>
        <div className="f"><span className="lb">Everyone</span><div className="toggles">{DIETS.map(([k, l]) => <button key={k} aria-pressed={people.every(x => x.diet === k)} onClick={() => setPeople(ps => ps.map(x => ({ ...x, diet: k })))}>{l}</button>)}</div></div>
        {people.map((x, i) => <div key={i} className="f dietrow"><span className="lb">{x.label || 'Person ' + (i + 1)}</span><div className="toggles">{DIETS.map(([k, l]) => <button key={k} aria-pressed={x.diet === k} onClick={() => setPeople(ps => ps.map((y, j) => j === i ? { ...y, diet: k } : y))}>{l}</button>)}</div></div>)}
        {people.some(x => x.diet === 'nonveg') && <div className="f"><span className="lb">Which meats come into the house?</span><div className="toggles">{MEATS.map(([k, l]) => <button key={k} aria-pressed={p.meats.includes(k)} onClick={() => set({ meats: p.meats.includes(k) ? p.meats.filter(m => m !== k) : [...p.meats, k] })}>{l}</button>)}</div></div>}
        <label className="check"><input type="checkbox" checked={p.noOnionGarlic} onChange={e => set({ noOnionGarlic: e.target.checked })} /> No onion or garlic for anyone</label></>}
      {step === 4 && <><h1>Which cuisines do you cook?</h1><p>We picked the usual ones for {p.states.join(' and ') || 'your state'}. Add any others your family enjoys.</p>
        <div className="toggles">{allCuisines.map(c => <button key={c} aria-pressed={p.cuisines.includes(c)} onClick={() => set({ cuisines: p.cuisines.includes(c) ? p.cuisines.filter(x => x !== c) : [...p.cuisines, c] })}>{c}</button>)}</div></>}
      {step === 5 && <><h1>The family's favourites</h1><p>Pick at least three dishes the family loves. More picks, better menus. ({p.familyFavs.length} picked)</p>
        <Pick list={choices} sel={p.familyFavs} onChange={v => set({ familyFavs: v })} /></>}
      {step === 6 && <CookStep p={p} set={set} choices={choices} cookName={p.cook === 'shared' ? 'everyone who cooks' : p.cook === 'helper' ? 'your cook' : people[+p.cook]?.label || 'the cook'} />}
      {step === 7 && <><h1>All set</h1><p>Here's what we'll use. The cook's choices count most, so cooking stays easy; the family's favourites come up often.</p>
        <ul className="summary"><li><b>{name}</b> · from {p.place ? p.place + ', ' : ''}{p.states.join(' + ')}</li><li>{people.length} {people.length === 1 ? 'person' : 'people'}: {people.map(x => `${x.label} (${x.age})`).join(', ')}</li>
          <li>{DIETS.map(([k, l]) => { const who = people.filter(x => x.diet === k).map(x => x.label); return who.length ? `${l}: ${who.join(', ')}` : '' }).filter(Boolean).join(' · ')}{people.some(x => x.diet === 'nonveg') ? ' (' + p.meats.join(', ') + ')' : ''}{p.noOnionGarlic ? ' · no onion or garlic' : ''}</li>
          <li>Cuisines: {p.cuisines.join(', ')}</li><li>{p.familyFavs.length} family favourites · cook: {p.cookUsual.length} usual, {p.cookLikes.length} enjoys, {p.cookAvoid.length} would rather not</li></ul>
        <div className="f budgetf"><label htmlFor="bud" className="lb">Weekly food budget (optional)</label>
          <div className="custom-row"><span className="rs">₹</span><label className="pq"><input id="bud" type="number" min="0" step="100" inputMode="numeric" placeholder="e.g. 3000" value={budget} onChange={e => setBudget(e.target.value)} /></label></div>
          <p className="note">If you set one, menus are planned to stay within it, using typical local prices until you scan your own bills. Leave it empty for no limit.</p></div>
        <p className="note">Any admin can change all of this later in Settings.</p></>}
    </div>
    <div className="su-nav">{step > 0 ? <button className="btn g" onClick={() => setStep(s => s - 1)}><Icon n="left" />Back</button> : onCancel && <button className="btn g" onClick={onCancel}>Cancel</button>}
      {step < STEPS.length - 1 ? <button className="btn p" disabled={!valid} onClick={next}>Next<Icon n="right" /></button>
        : <button className="btn p" disabled={busy} onClick={finish}><Icon n="sparkle" />{busy ? 'Building your menu…' : 'Build my weekly menu'}</button>}</div>
  </div>;
}

/** Searchable grid of dish photos; tap to pick. */
function Pick({ list, sel, onChange, max }: { list: LibDish[]; sel: string[]; onChange: (v: string[]) => void; max?: number }) {
  const [q, setQ] = useState(''); const [t, setT] = useState('all');
  const shown = list.filter(d => (t === 'all' || d.type === t) && (!q || d.name.toLowerCase().includes(q.toLowerCase())));
  return <div className="pickgrid-wrap"><div className="pk-top"><label className="search"><Icon n="search" /><input type="search" placeholder="Search dishes" value={q} onChange={e => setQ(e.target.value)} /></label></div>
    <div className="filters">{[['all', 'All'], ['b', 'Breakfast'], ['l', 'Lunch'], ['w', 'Weekend'], ['s', 'Snack'], ['sd', 'Side'], ['r', 'Rice']].map(([k, l]) => <button key={k} aria-pressed={t === k} onClick={() => setT(k)}>{l}</button>)}</div>
    <div className="pickgrid">{shown.slice(0, 120).map(d => { const on = sel.includes(d.id); return <button key={d.id} className={'pd' + (on ? ' on' : '')} aria-pressed={on}
      onClick={() => onChange(on ? sel.filter(x => x !== d.id) : max && sel.length >= max ? sel : [...sel, d.id])}>
      <Art svg={dishPic({ ...d, ing: d.ing as any, p: 0, c: 0, f: 0, goes: '', chut: [], prep: [], steps: [] } as any)} /><span>{d.name}</span><small>{TYPE[d.type]} · {d.cuisine}</small>{on && <i className="tick"><Icon n="check" /></i>}</button> })}</div></div>;
}

function CookStep({ p, set, choices, cookName }: { p: Profile; set: (x: Partial<Profile>) => void; choices: LibDish[]; cookName: string }) {
  const [tab, setTab] = useState<'cookUsual' | 'cookLikes' | 'cookAvoid'>('cookUsual');
  const T = { cookUsual: ['Usually makes', `Dishes ${cookName} already makes often`], cookLikes: ['Enjoys making', `Dishes ${cookName} likes to cook`], cookAvoid: ['Would rather not', `Dishes ${cookName} would rather not make, even if others ask`] } as const;
  return <><h1>What does {cookName} like to cook?</h1><p>The cook's comfort matters: the menu leans on what they make well and enjoy, and keeps away from what they'd rather not cook. Only you see these answers.</p>
    <div className="seg" role="group">{(Object.keys(T) as (keyof typeof T)[]).map(k => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{T[k][0]} ({p[k].length})</button>)}</div>
    <p className="note" style={{ margin: '4px 0' }}>{T[tab][1]}</p>
    <Pick list={choices} sel={p[tab]} onChange={(v: string[]) => set({ [tab]: v } as any)} /></>;
}
