import { createPortal } from 'react-dom';
import { HEALTH_HELP, HealthMeter, rupees } from '../lib/extras';
import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { portions, childWeight, qty, dishCost, dishHealth, type Dish, type Ingredient } from '@family-menu/planner';
import { dishArt, fruitArt, drinkArt, ingArt } from '@family-menu/art';
import { dishPic, fruitPic, drinkPic } from '../lib/pic';
import { useApp } from '../App';
import { supabase, callFn } from '../lib/supabase';
import { discardDrafts, type FamilyData } from '../lib/data';
import { Art, CloseBtn, Icon, col, useSheet, useToast } from '../lib/ui';
import { pickPhoto, uploadFamilyPhoto } from '../lib/upload';
import { FavRow } from './People';

export const TYPE: Record<string, string> = { b: 'Breakfast', l: 'Lunch', w: 'Weekend', s: 'Snack', sd: 'Side', r: 'Rice', br: 'Bread', c: 'Chutney', so: 'Soup', sa: 'Sauces & dips', ds: 'Dessert', fr: 'Fruit', dr: 'Drink' };
const TAGN: Record<string, string> = { ck: 'Chicken', pn: 'Paneer', eg: 'Egg', fi: 'Fish', sp: 'Sprouts', tr: 'Treat', rh: 'Reheats well', sd: 'South Indian', nd: 'North Indian', kid: 'Kid-friendly', lt: 'Light', dn: 'Can be dinner', ir: 'Iron-rich', ca: 'Calcium-rich', bt: 'Batter', ap: 'With aapam', basic: 'Basic', po: 'Potato' };
const ING = /^(.+?)\s+([\d.]+)\s*(g|ml|pc|tsp|tbsp)$/;
export const typeOf = (id: string, fd: FamilyData) => fd.lib.fruits.some(o => o.id === id) ? 'fr' : fd.lib.drinks.some(o => o.id === id) ? 'dr' : fd.lib.dishes[id]?.type || 'l';
export const nameOf = (id: string, fd: FamilyData) => (fd.lib.dishes[id] || fd.lib.fruits.find(o => o.id === id) || fd.lib.drinks.find(o => o.id === id))?.name || '—';
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s;
const refresh = (qc: ReturnType<typeof useQueryClient>, fid: string) => qc.invalidateQueries({ queryKey: ['family', fid] });

export function LibraryView() {
  const { fd } = useApp(); const { open } = useSheet(); const [tab, setTab] = useState<'dishes' | 'fruits' | 'drinks'>('dishes'); const [scope, setScope] = useState<'mine' | 'all'>('mine'); const [type, setType] = useState('all'); const ours: string[] = fd.settingsRow?.profile?.cuisines || []; const boost: Record<string, number> = fd.settingsRow?.taste?.boost || {};
  const [cui, setCui] = useState(ours.length ? 'ours' : 'all'); const pr = fd.settingsRow?.profile || {}; const homes: string[] = pr.states?.length ? pr.states : pr.state ? [pr.state] : []; const local = (x: any) => (x.regions || []).some((r: string) => homes.includes(r));
  const rank = (x: Dish) => (boost[x.id] || 0) * 2 + (homes.includes(x.region || '') ? 1.5 : 0) + (ours.includes(x.cuisine || '') ? .5 : 0);
  const prodRank = (x: any) => (fd.lib.enabled(x.id) ? 2 : 0) + (local(x) ? 3 : 0) + (boost[x.id] || 0); const [q, setQ] = useState('');
  const cuisines = useMemo(() => [...new Set(Object.values(fd.lib.dishes).map(d => d.cuisine).filter(Boolean) as string[])].sort(), [fd]);
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return Object.values(fd.lib.dishes).filter(x => (scope === 'all' || fd.mine.has(x.id)) && (type === 'all' || x.type === type) && (cui === 'all' || (cui === 'ours' ? ours.includes(x.cuisine || '') : x.cuisine === cui)) && (!s || (x.cuisine || '').toLowerCase().includes(s) || x.name.toLowerCase().includes(s) || x.tags.some(t => (TAGN[t] || '').toLowerCase().includes(s)) || x.ing.some(i => i.n.includes(s)))).sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name)) }, [fd, q, type, cui, scope]);
  const on = fd.lib.enabled; const nMine = Object.keys(fd.lib.dishes).filter(id => fd.mine.has(id)).length;
  const ruleOff = (id: string) => !fd.fits(id) && !fd.stateOff.includes(fd.dishRows[id]?.rowId || id);
  const label = (x: Dish) => x.chk ? <> · <em className="chk">Check ingredients</em></> : scope === 'all' ? (ruleOff(x.id) ? ' · Not for your food rules' : fd.mine.has(x.id) ? ' · In My recipes' : '') : !on(x.id) ? ' · Off' : x.custom ? ' · Family' : '';
  return <>
    <div className="ph"><div><h1>Recipes</h1></div></div>
    <div className="maintabs" role="tablist" aria-label="Which recipes"><button role="tab" aria-selected={scope === 'mine'} onClick={() => setScope('mine')}>My recipes<small>{nMine + fd.lib.fruits.filter(f => on(f.id)).length + fd.lib.drinks.filter(d => on(d.id)).length} items</small></button>
      <button role="tab" aria-selected={scope === 'all'} onClick={() => setScope('all')}>All recipes<small>{Object.keys(fd.lib.dishes).length + fd.lib.fruits.length + fd.lib.drinks.length} items</small></button></div>
    <div className="lt"><div className="seg" role="group" aria-label="Kind">{(['dishes', 'fruits', 'drinks'] as const).map(k => <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k}>{cap(k)}</button>)}</div>
      {tab === 'dishes' && <label className="search"><Icon n="search" /><input type="search" placeholder="Search dishes, tags or ingredients" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" /></label>}</div>
    {tab === 'dishes' ? <>
      <p className="note scope-note">{scope === 'mine' ? 'Your weekly menu and swaps only use these dishes. Find more in All recipes and add them here.' : 'Every recipe in the shared library. Open one and tap Add to My recipes to cook it, plan it or change it for your family.'}</p>
      <div className="filters" role="group" aria-label="Filter by type">{[['all', 'All'], ...Object.entries(TYPE).filter(([k]) => !['fr', 'dr'].includes(k))].map(([k, l]) => <button key={k} onClick={() => setType(k)} aria-pressed={type === k} style={k === 'all' ? undefined : col(k)}>{l}</button>)}</div>
      {cuisines.length > 1 && <div className="filters" role="group" aria-label="Filter by cuisine">{[...(ours.length ? ['ours'] : []), 'all', ...cuisines].map(k => <button key={k} onClick={() => setCui(k)} aria-pressed={cui === k}>{k === 'all' ? 'All cuisines' : k === 'ours' ? 'Our cuisines' : k}</button>)}</div>}
      <div className="grid lib-grid">{list.map((x, i) => <button key={x.id} className={'rc' + ((scope === 'all' ? !ruleOff(x.id) : on(x.id)) ? '' : ' off')} style={{ ...col(x.type), ['--i' as any]: Math.min(i, 16) }} onClick={e => open(<RecipeSheet id={x.id} />, e.currentTarget)}>
        <Art svg={dishPic(x as any)} /><span className="ty">{TYPE[x.type]}{x.cuisine ? ' · ' + x.cuisine : ''}{label(x)}</span><h3>{x.name}</h3>
        <span className="mac"><span><b>{x.p}</b> g protein</span><span><b>{x.f}</b> g fibre</span></span><HealthMeter h={dishHealth(x, fd.lib)} size="sm" /></button>)}{!list.length && <div className="empty">{scope === 'mine' && !q && type === 'all' ? 'No recipes yet. Open All recipes and add the dishes you cook.' : 'No recipes match.'}</div>}</div></>
      : <div className="grid lib-grid">{[...(tab === 'fruits' ? fd.lib.fruits : fd.lib.drinks)].filter((x: any) => scope === 'all' || on(x.id)).sort((a: any, b: any) => prodRank(b) - prodRank(a) || a.name.localeCompare(b.name)).map((x: any, i) => { const t = tab === 'fruits' ? 'fr' : 'dr'; return <button key={x.id} className={'rc' + (on(x.id) ? '' : ' off')} style={{ ...col(t), ['--i' as any]: i }} onClick={e => open(<RecipeSheet id={x.id} />, e.currentTarget)}>
        <Art svg={t === 'fr' ? fruitPic(x) : drinkPic(x)} /><span className="ty">{TYPE[t]}{local(x) ? ' · Local' : ''}{x.gap ? ' · fills ' + x.gap : ''}{!on(x.id) ? ' · Off' : t === 'dr' && !x.kid ? ' · Adults only' : ''}</span><h3>{x.name}</h3>
        <span className="mac"><span><b>{x.p}</b> g protein</span><span><b>{x.f}</b> g fibre</span></span></button> })}</div>}
    {scope === 'mine' && createPortal(<button className="fab" onClick={e => open(tab === 'dishes' ? <EditDish id={null} /> : <ProduceForm kind={tab} />, e.currentTarget)}><Icon n="plus" />Add {tab === 'dishes' ? 'recipe' : tab === 'fruits' ? 'fruit' : 'drink'}</button>, document.body)}
  </>;
}

function Ingredients({ ing, home }: { ing: Ingredient[]; home: number }) {
  const [scale, setScale] = useState<'one' | 'home'>('home'); const [done, setDone] = useState<Set<number>>(new Set()); const k = scale === 'home' ? home : 1;
  return <div className="sec"><h3>Ingredients<div className="seg" role="group" aria-label="Quantity"><button onClick={() => setScale('one')} aria-pressed={scale === 'one'}>1 portion</button><button onClick={() => setScale('home')} aria-pressed={scale === 'home'}>Household</button></div></h3>
    {ing.length ? <ul className="ing">{ing.map((i, n) => <li key={n}><button className={done.has(n) ? 'done' : ''} aria-pressed={done.has(n)} onClick={() => setDone(s => { const c = new Set(s); c.has(n) ? c.delete(n) : c.add(n); return c })}>
      <span className={'cb' + (done.has(n) ? ' on' : '')}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span><Art svg={ingArt(i.n, 'ia')} /><span>{cap(i.n)}</span><span className="q">{qty(i.q * k, i.u)}</span></button></li>)}</ul> : <p className="note" style={{ margin: 0 }}>No ingredients listed.</p>}</div>;
}
/** Time, serving note and a video search for the dish. */
function Facts({ x }: { x: Dish }) {
  const { fd } = useApp(); const c = dishCost(x, fd.lib, fd.prices || {}); const fam = c.cost * portions(fd.settings) * (['l', 'w', 'r', 'br', 'sd'].includes(x.type) ? 1 + fd.settings.dinnerShare : 1);
  const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${x.name} recipe ${x.region && x.region !== 'International' ? x.region : ''}`.trim());
  return <div className="facts">{x.timeMin ? <span><Icon n="clock" />{x.timeMin >= 60 ? `${Math.floor(x.timeMin / 60)} h ${x.timeMin % 60 ? (x.timeMin % 60) + ' min' : ''}` : x.timeMin + ' min'}</span> : null}
    {x.region && <span><Icon n="pin" />{x.region}</span>}
    {c.cost > 0 && c.known >= .5 && <span className="cost" title={c.known < .9 ? 'Some ingredients have no price yet' : 'From your bills and typical local prices'}>≈ {rupees(c.cost)} a portion · {rupees(fam)} for your family{c.known < .9 ? '*' : ''}</span>}
    {x.serves && <span className="sv">{x.serves}</span>}
    <a className="btn sm yt" href={yt} target="_blank" rel="noopener noreferrer"><Icon n="play" />Watch on YouTube</a></div>;
}
/** How much you eat → what you get. Scales the per-portion figures by weight. */
function Amount({ x }: { x: Dish }) {
  const base = x.portionG || 0; const [g, setG] = useState(base || 0);
  if (!base) return <Macros x={x} />;
  const k = g / base; const steps = [Math.round(base / 2), base, Math.round(base * 1.5), base * 2, 1000, 1500].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
  const f = (v: number) => (Math.round(v * k * 10) / 10).toString();
  return <div className="sec amount"><h3>How much are you eating?</h3>
    <div className="amt-row"><input type="range" min={Math.round(base / 4)} max={Math.max(1500, base * 3)} step={10} value={g} onChange={e => setG(+e.target.value)} aria-label="Amount in grams" />
      <b className="amt-g">{g >= 1000 ? (g / 1000).toFixed(g % 1000 ? 2 : 0).replace(/0$/, '') + ' kg' : g + ' g'}</b></div>
    <div className="toggles">{steps.map(v => <button key={v} type="button" aria-pressed={g === v} onClick={() => setG(v)}>{v === base ? `1 portion (${v} g)` : v >= 1000 ? v / 1000 + ' kg' : v + ' g'}</button>)}</div>
    <div className="macros four">{([['Protein', x.p, 'g'], ['Carbs', x.c, 'g'], ['Fibre', x.f, 'g'], ['Energy', x.kcal || 0, 'kcal']] as const).map(([l, v, u]) => <div key={l}><b>{f(+v)}<small style={{ fontSize: 13 }}> {u}</small></b><span>{l}</span></div>)}</div>
    <p className="note" style={{ margin: 0 }}>Approximate, worked out from the recipe. One portion is about {base} g cooked.</p></div>;
}
const Macros = ({ x }: { x: { p: number; c: number; f: number } }) => <div className="macros">{([['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fibre']] as const).map(([k, l]) => <div key={k}><b>{+(x as any)[k] || 0}<small style={{ fontSize: 14 }}> g</small></b><span>{l}</span></div>)}</div>;

export function RecipeSheet({ id }: { id: string }) {
  const { fd, admin, uid, fid } = useApp(); const { open, close } = useSheet(); const toast = useToast(); const qc = useQueryClient(); const on = fd.lib.enabled(id);
  const [sure, setSure] = useState(false);
  async function toggle() { const row = fd.dishRows[id]?.rowId || id; const isProd = !fd.lib.dishes[id];
    const { error } = isProd ? await supabase.from(fd.lib.fruits.some(f => f.id === id) ? 'fruits' : 'drinks').update({ enabled: !on }).eq('id', id) : await supabase.from('dish_state').upsert({ family_id: fid, dish_id: row, enabled: !on });
    if (error) return toast(error.message); await discardDrafts(fid); refresh(qc, fid); toast(on ? 'Removed from My recipes' : 'Added to My recipes'); close() }
  const pr: any = fd.lib.fruits.find(o => o.id === id) || fd.lib.drinks.find(o => o.id === id);
  if (pr) { const t = fd.lib.fruits.includes(pr) ? 'fr' : 'dr'; const ing = t === 'fr' ? [{ n: pr.name, q: pr.q, u: pr.u }] : pr.ing;
    return <div style={col(t)}><div className="sh-top"><Art svg={t === 'fr' ? fruitPic(pr, 'float hero', 'lg') : drinkPic(pr, 'float hero', 'lg')} /><CloseBtn /><span className="ty">{TYPE[t]}</span><h2>{pr.name}</h2>
      <div className="tags">{t === 'dr' && <span>{pr.kid ? 'Fine for children' : 'Adults only'}</span>}{pr.gap && <span>Fills a {pr.gap} gap</span>}</div></div>
      <div className="in"><Macros x={pr} /><Ingredients ing={ing} home={t === 'dr' && !pr.kid ? portions(fd.settings) - childWeight(fd.settings) : portions(fd.settings)} />
        {admin && <div className="sh-acts"><button className="btn" onClick={toggle}>{on ? 'Remove from My recipes' : 'Add to My recipes'}</button>
          <button className="btn g" onClick={async () => { if (!sure) return setSure(true); const { error } = await supabase.from(t === 'fr' ? 'fruits' : 'drinks').delete().eq('id', id); if (error) return toast(error.message); await discardDrafts(fid); refresh(qc, fid); close(); toast('Removed') }}><Icon n="trash" />{sure ? 'Tap again to remove' : 'Remove'}</button></div>}</div></div> }
  const x = fd.lib.dishes[id]; if (!x) return null; const meta = fd.dishRows[id];
  const mine = fd.mine.has(id);
  async function setMine(v: boolean) { const { error } = await supabase.from('dish_state').upsert({ family_id: fid, dish_id: meta?.rowId || id, enabled: v });
    if (!error && v && !fd.mine.curated) await supabase.from('family_settings').update({ curated: true }).eq('family_id', fid);
    if (error) return toast(error.message); await discardDrafts(fid); refresh(qc, fid); toast(v ? 'Added to My recipes' : 'Removed from My recipes'); close() }
  const canEdit = mine && (admin || (x.custom && meta?.owner === uid)); const isCopy = meta?.scope === 'family' && !!meta.origin;
  const goes = ({ R: 'Rice days', T: 'Roti days', E: 'Rice or roti days', S: 'Complete meal', solo: 'Served as the main' } as any)[x.goes];
  const home = portions(fd.settings) * (['l', 'w', 'r', 'br', 'sd'].includes(x.type) ? 1 + fd.settings.dinnerShare : 1);
  async function share() { const { error } = await supabase.rpc('submit_dish', { p_dish: meta.rowId }); if (error) return toast(error.message.replace(/^.*?: /, '')); refresh(qc, fid); toast('Sent for approval. Once approved, every family can use it.') }
  async function del() { if (!sure) return setSure(true); const { error } = await supabase.from('dishes').delete().eq('id', meta.rowId); if (error) return toast(error.message); await discardDrafts(fid); refresh(qc, fid); close(); toast(isCopy ? 'Reset to the original recipe' : 'Recipe deleted') }
  return <div style={col(x.type)}><div className="sh-top"><Art svg={dishPic(x as any, 'float hero', 'lg')} /><CloseBtn />{canEdit && <button className="sh-edit" onClick={() => open(<EditDish id={id} />)} aria-label={'Edit ' + x.name}><Icon n="edit" />{x.custom ? 'Edit' : 'Customise'}</button>}<span className="ty">{TYPE[x.type]}{goes ? ' · ' + goes : ''}{x.custom ? ' · family recipe' : ''}</span><h2>{x.name}</h2>
    <div className="tags">{x.cuisine && <span>{x.cuisine}</span>}{x.tags.filter(t => TAGN[t] && !(x.cuisine && TAGN[t] === x.cuisine)).map(t => <span key={t}>{TAGN[t]}</span>)}{mine && !on && <span>Doesn't fit your food rules</span>}{mine && <span>In My recipes</span>}{x.submission && x.submission !== 'none' && <span>{({ pending: 'Waiting for approval', approved: 'In the shared library', rejected: 'Not accepted' } as any)[x.submission]}</span>}</div></div>
    <div className="in">{x.chk && <div className="warnbox">Check ingredients: these quantities and figures are placeholders until your family edits this recipe.</div>}
      <Facts x={x} /><HealthBlock x={x} /><Amount x={x} /><FavRow dishId={id} />
      {x.parts?.length && x.parts.every(p => fd.lib.dishes[p]) ? <MealParts parts={x.parts} /> : <><Ingredients ing={x.ing} home={home} />
      {!!x.chut.length && <div className="sec"><h3>Served with</h3><div className="names">{x.chut.map(c => fd.lib.dishes[c] && <button key={c} className="dn sm" style={col('c')} onClick={e => open(<RecipeSheet id={c} />, e.currentTarget)}>{fd.lib.dishes[c].name}</button>)}</div></div>}
      <Method x={x} /></>}
      {!mine && <p className="note">Add this to My recipes to plan it, swap it in or change it for your family.{!admin && ' Ask a family admin to add it.'}</p>}
      <div className="sh-acts">{!mine && admin && <button className="btn p" onClick={() => setMine(true)}><Icon n="plus" />Add to My recipes</button>}
        {mine && admin && <button className="btn danger" onClick={() => { if (!sure) return setSure(true); setMine(false) }}><Icon n="trash" />{sure ? 'Tap again to remove' : 'Remove from My recipes'}</button>}
        {x.custom && canEdit && <PhotoButton rowId={meta.rowId} status={x.photoStatus} />}
        {x.custom && canEdit && !isCopy && x.submission !== 'pending' && x.submission !== 'approved' && <button className="btn" onClick={share}><Icon n="share" />Share to the library</button>}
        {x.custom && canEdit && <button className="btn g" onClick={del}><Icon n={isCopy ? 'undo' : 'trash'} />{sure ? 'Tap again to confirm' : isCopy ? 'Reset to original' : 'Delete'}</button>}</div></div></div>;
}

/** Ask for an AI photo of a family recipe, optionally from a photo of the family's own dish. */
function PhotoButton({ rowId, status }: { rowId: string; status?: string }) {
  const { fid } = useApp(); const toast = useToast(); const qc = useQueryClient(); const [busy, setBusy] = useState(false);
  async function go(withRef: boolean) {
    let reference_path: string | undefined;
    if (withRef) { const f = await pickPhoto('camera'); if (!f) return; setBusy(true); try { reference_path = await uploadFamilyPhoto(fid, f, 'ref', 1024) } catch (e) { setBusy(false); return toast((e as Error).message) } }
    setBusy(true); toast(withRef ? 'Making a photo from yours. This takes about half a minute.' : 'Making a photo. This takes about half a minute.');
    try { const r = await callFn<any>('generate-photo', { dish_id: rowId, reference_path }); if (r.status !== 'ready') throw new Error(r.error || 'The photo could not be made'); await refresh(qc, fid); toast('Photo ready') }
    catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }
  if (busy || status === 'working') return <button className="btn" disabled><Icon n="image" />Making photo…</button>;
  return <><button className="btn" onClick={() => go(false)}><Icon n="image" />{status === 'ready' ? 'New photo' : 'Make a photo'}</button><button className="btn" onClick={() => go(true)}><Icon n="camera" />From my photo</button></>;
}

const TAGSEL = ['ck', 'pn', 'eg', 'fi', 'sp', 'tr', 'rh', 'sd', 'nd', 'kid', 'lt', 'dn', 'ir', 'ca', 'bt', 'ap', 'po', 'basic'];
export function EditDish({ id }: { id: string | null }) {
  const { fd, fid, uid } = useApp(); const { open, close } = useSheet(); const toast = useToast(); const qc = useQueryClient();
  const x: Dish = id ? fd.lib.dishes[id] : { id: '', name: '', type: 'l', goes: 'E', p: 10, c: 30, f: 5, tags: [], chut: [], ing: [], prep: [], steps: [] };
  const meta = id ? fd.dishRows[id] : null;
  const [f, setF] = useState({ cuisine: x.cuisine || '', name: x.name, type: x.type, goes: x.goes, p: x.p, c: x.c, f: x.f, ing: x.ing.map(i => `${i.n} ${i.q}${i.u}`).join('\n'), steps: x.steps.join('\n'), prep: x.prep.map(p => `${p.k}: ${p.t}`).join('\n') });
  const [tags, setTags] = useState(new Set(x.tags)); const [chut, setChut] = useState(new Set(x.chut)); const [busy, setBusy] = useState(false); const [paste, setPaste] = useState('');
  const [preview, setPreview] = useState(dishArt(x as any, 'pop'));
  const ing = () => f.ing.split('\n').map(s => s.trim().match(ING)).filter(Boolean).map(m => ({ n: m![1].toLowerCase(), q: +m![2], u: m![3] as Ingredient['u'] }));
  useEffect(() => { const t = setTimeout(() => setPreview(dishArt({ name: f.name || 'Dish', type: f.type, ing: ing() } as any, 'pop')), 200); return () => clearTimeout(t) }, [f.name, f.type, f.ing]);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  async function fill() { if (!paste.trim()) return; setBusy(true);
    try { const r = await callFn<any>('recipe-fill', { text: paste, family_id: fid });
      setF({ cuisine: r.cuisine || f.cuisine, name: r.name || f.name, type: r.type || f.type, goes: r.goes ?? f.goes, p: r.protein ?? f.p, c: r.carbs ?? f.c, f: r.fibre ?? f.f, ing: (r.ingredients || []).map((i: any) => `${i.n} ${i.q}${i.u}`).join('\n'), steps: (r.steps || []).join('\n'), prep: (r.prep || []).map((p: any) => `${p.k}: ${p.t}`).join('\n') });
      setTags(new Set(r.tags || [])); toast('Filled in. Check everything before saving.') } catch (e) { toast((e as Error).message) } finally { setBusy(false) } }
  async function scan(from: 'camera' | 'gallery') {
    const file = await pickPhoto(from); if (!file) return; setBusy(true); toast('Reading the recipe…');
    try { const path = await uploadFamilyPhoto(fid, file, 'scan'); const r = await callFn<any>('scan-recipe', { family_id: fid, path });
      setF({ cuisine: r.cuisine || f.cuisine, name: r.name || f.name, type: r.type || f.type, goes: r.goes ?? f.goes, p: Math.round(r.protein ?? f.p), c: Math.round(r.carbs ?? f.c), f: Math.round(r.fibre ?? f.f),
        ing: (r.ingredients || []).map((i: any) => `${i.n} ${+(+i.q).toFixed(2)}${i.u}`).join('\n'), steps: (r.steps || []).join('\n'), prep: (r.prep || []).map((p: any) => `${p.k}: ${p.t}`).join('\n') });
      setTags(new Set(r.tags || [])); toast('Recipe read. Check the quantities before saving.') }
    catch (e) { toast((e as Error).message) } finally { setBusy(false) } }
  async function save(e: React.FormEvent) {
    e.preventDefault(); const bad = f.ing.split('\n').filter(s => s.trim() && !s.trim().match(ING)); if (bad.length) return toast('Check this ingredient line: ' + bad[0].slice(0, 30));
    const row = { cuisine: f.cuisine.trim().slice(0, 40), name: f.name.trim().slice(0, 60), type: f.type, goes: f.goes, protein: +f.p || 0, carbs: +f.c || 0, fibre: +f.f || 0, tags: [...tags], chutneys: [...chut], ingredients: ing(),
      steps: f.steps.split('\n').map(s => s.trim()).filter(Boolean), prep: f.prep.split('\n').map(s => s.trim()).filter(Boolean).map(s => { const m = s.match(/^([SN])\s*:\s*(.+)$/i); return m ? { k: m[1].toUpperCase(), t: m[2] } : { k: 'S', t: s } }),
      needs_check: false, updated_by: uid };
    if (!row.name) return toast('Give the recipe a name'); setBusy(true);
    let res;
    if (meta?.scope === 'family') res = await supabase.from('dishes').update({ ...row, version: undefined }).eq('id', meta.rowId).select('id').single();
    else res = await supabase.from('dishes').insert({ ...row, scope: 'family', family_id: fid, owner_user_id: uid, origin_id: id || null, visibility: 'family' }).select('id').single();
    setBusy(false); if (res.error) return toast(res.error.message);
    await supabase.from('events').insert({ family_id: fid, user_id: uid, type: 'recipe.created', payload: { dish: res.data.id } });
    await discardDrafts(fid); await refresh(qc, fid); toast('Recipe saved'); close(); setTimeout(() => open(<RecipeSheet id={id || res.data!.id} />), 50);
  }
  const llm = fd.flags.recipe_llm_fill === true;
  return <form className="form" onSubmit={save}><CloseBtn />
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginRight: 48 }}><div className="fart"><Art svg={preview} /></div><div><h2>{id ? (meta?.scope === 'global' ? 'Edit a family copy' : 'Edit recipe') : 'Add a recipe'}</h2><p className="note" style={{ margin: '4px 0 0' }}>After saving, you can make a photo of it from the recipe.</p></div></div>
    {!id && <div className="scanbox"><Icon n="camera" /><span><b>{busy ? 'Reading the recipe…' : 'Scan a recipe from a book'}</b><small>Photograph a cookbook page or a handwritten card. The form fills itself; you check it.</small>
      <span className="sb-acts"><button type="button" className="btn sm p" onClick={() => scan('camera')} disabled={busy}><Icon n="camera" />Take a photo</button><button type="button" className="btn sm" onClick={() => scan('gallery')} disabled={busy}><Icon n="image" />Choose from gallery</button></span></span></div>}
    {llm && !id && <div className="f"><label htmlFor="paste">Paste a recipe to fill the form</label><textarea id="paste" value={paste} onChange={e => setPaste(e.target.value)} placeholder="Paste any recipe text here" /><button type="button" className="btn" onClick={fill} disabled={busy}>{busy ? 'Reading…' : 'Fill the form'}</button></div>}
    <div className="f"><label htmlFor="fName">Name</label><input id="fName" required maxLength={60} value={f.name} onChange={set('name')} /></div>
    <div className="f"><label htmlFor="fCui">Cuisine</label><input id="fCui" list="cuisines" maxLength={40} value={f.cuisine} onChange={set('cuisine')} placeholder="North Indian, Kerala, Continental…" />
      <datalist id="cuisines">{['North Indian', 'South Indian', 'Kerala', 'Mangalorean', 'Indo-Chinese', 'Continental', 'Street food', 'Indian'].map(c => <option key={c} value={c} />)}</datalist></div>
    <div className="two"><div className="f"><label htmlFor="fType">Type</label><select id="fType" value={f.type} onChange={set('type')}>{Object.entries(TYPE).filter(([k]) => !['fr', 'dr'].includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div className="f"><label htmlFor="fGoes">Goes with</label><select id="fGoes" value={f.goes} onChange={set('goes')}>{[['', 'Not a main'], ['R', 'Rice days'], ['T', 'Roti days'], ['E', 'Either'], ['S', 'Complete meal'], ['solo', 'Rice served as main']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div></div>
    <div className="two">{([['p', 'Protein g'], ['c', 'Carbs g'], ['f', 'Fibre g']] as const).map(([k, l]) => <div key={k} className="f"><label htmlFor={'f' + k}>{l}</label><input id={'f' + k} type="number" min="0" step="0.5" inputMode="decimal" value={(f as any)[k]} onChange={set(k)} /></div>)}</div>
    <div className="f"><span className="lb">Tags</span><div className="toggles">{TAGSEL.map(t => <button type="button" key={t} aria-pressed={tags.has(t)} onClick={() => setTags(s => { const n = new Set(s); n.has(t) ? n.delete(t) : n.add(t); return n })}>{TAGN[t]}</button>)}</div></div>
    <div className="f"><span className="lb">Chutneys served with it</span><div className="toggles">{Object.values(fd.lib.dishes).filter(o => o.type === 'c').map(o => <button type="button" key={o.id} aria-pressed={chut.has(o.id)} onClick={() => setChut(s => { const n = new Set(s); n.has(o.id) ? n.delete(o.id) : n.add(o.id); return n })}>{o.name}</button>)}</div></div>
    <div className="f"><label htmlFor="fIng">Ingredients for one adult portion</label><textarea id="fIng" value={f.ing} onChange={set('ing')} placeholder={'onion 50g\ntomato 60g\ncumin seeds 0.5tsp'} /><span className="hint">One per line: item, quantity, unit (g, ml, pc, tsp or tbsp).</span></div>
    <div className="f"><label htmlFor="fSteps">Method</label><textarea id="fSteps" value={f.steps} onChange={set('steps')} placeholder="One step per line" /></div>
    <div className="f"><label htmlFor="fPrep">Prep ahead</label><textarea id="fPrep" value={f.prep} onChange={set('prep')} placeholder={'S: Soak rajma\nN: Thaw chicken'} /><span className="hint">Start a line with S: for a Sunday job or N: for the evening before.</span></div>
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><button className="btn p" disabled={busy}><Icon n="check" />Save recipe</button><button type="button" className="btn g" onClick={close}>Cancel</button></div>
  </form>;
}

function ProduceForm({ kind }: { kind: 'fruits' | 'drinks' }) {
  const { fid, uid } = useApp(); const { close } = useSheet(); const toast = useToast(); const qc = useQueryClient();
  const [f, setF] = useState({ name: '', p: 1, c: 15, f: 2, q: 1, u: 'pc', ing: '', kid: '1', gap: '' }); const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function save(e: React.FormEvent) { e.preventDefault(); if (!f.name.trim()) return;
    const base = { family_id: fid, name: f.name.trim().slice(0, 40), protein: +f.p, carbs: +f.c, fibre: +f.f, created_by: uid, sort: 99 };
    const { error } = kind === 'fruits' ? await supabase.from('fruits').insert({ ...base, quantity: +f.q || 1, unit: f.u })
      : await supabase.from('drinks').insert({ ...base, kid_ok: f.kid === '1', gap: f.gap, ingredients: f.ing.split('\n').map(s => s.trim().match(ING)).filter(Boolean).map(m => ({ n: m![1].toLowerCase(), q: +m![2], u: m![3] })) });
    if (error) return toast(error.message); await discardDrafts(fid); refresh(qc, fid); close(); toast('Added to the library') }
  const art = kind === 'fruits' ? fruitArt({ name: f.name || 'Fruit' } as any, 'pop') : drinkArt({ name: f.name || 'Drink' } as any, 'pop');
  return <form className="form" onSubmit={save}><CloseBtn />
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginRight: 48 }}><div className="fart"><Art svg={art} /></div><h2>Add a {kind === 'fruits' ? 'fruit' : 'drink'}</h2></div>
    <div className="f"><label htmlFor="pName">Name</label><input id="pName" required maxLength={40} value={f.name} onChange={set('name')} /></div>
    <div className="two">{([['p', 'Protein g'], ['c', 'Carbs g'], ['f', 'Fibre g']] as const).map(([k, l]) => <div key={k} className="f"><label htmlFor={'p' + k}>{l}</label><input id={'p' + k} type="number" min="0" step="0.1" value={(f as any)[k]} onChange={set(k)} /></div>)}</div>
    {kind === 'fruits' ? <div className="two"><div className="f"><label htmlFor="pq">Per adult portion</label><input id="pq" type="number" min="0" value={f.q} onChange={set('q')} /></div><div className="f"><label htmlFor="pu">Unit</label><select id="pu" value={f.u} onChange={set('u')}><option value="pc">pieces</option><option value="g">grams</option></select></div></div>
      : <><div className="f"><label htmlFor="pi">Ingredients per adult portion</label><textarea id="pi" value={f.ing} onChange={set('ing')} placeholder={'lemon 0.5pc\nhoney 1tsp'} /></div>
        <div className="two"><div className="f"><label htmlFor="pk">Children can have it</label><select id="pk" value={f.kid} onChange={set('kid')}><option value="1">Yes</option><option value="0">No, adults only</option></select></div><div className="f"><label htmlFor="pg">Fills a gap</label><select id="pg" value={f.gap} onChange={set('gap')}><option value="">None</option><option value="fibre">Fibre</option><option value="protein">Protein</option></select></div></div></>}
    <div style={{ display: 'flex', gap: 10 }}><button className="btn p"><Icon n="check" />Add</button><button type="button" className="btn g" onClick={close}>Cancel</button></div></form>;
}

/** Method and prep-ahead for one dish. */
function Method({ x }: { x: Dish }) {
  return <><div className="sec"><h3>Method</h3>{x.steps.length ? <ol className="steps">{x.steps.map((s, i) => <li key={i}><span>{s}</span></li>)}</ol> : <p className="note" style={{ margin: 0 }}>The method is being written. Check back in a few minutes.</p>}</div>
    {!!x.prep.length && <div className="sec"><h3>Prep ahead</h3><div className="prepn">{x.prep.map((p, i) => <div key={i}><b>{p.k === 'S' ? 'Sunday' : 'Evening before'}</b> · {p.t}</div>)}</div></div>}</>;
}
/** A meal made of separate preparations (kappa + meen curry): one tab per part, each with its own ingredients and method. */
function MealParts({ parts }: { parts: string[] }) {
  const { fd } = useApp(); const { open } = useSheet(); const [t, setT] = useState(0); const x = fd.lib.dishes[parts[t]];
  const home = portions(fd.settings) * (['l', 'w', 'r', 'br', 'sd'].includes(x.type) ? 1 + fd.settings.dinnerShare : 1);
  return <div className="sec parts"><h3>This meal has {parts.length} parts</h3>
    <p className="note">Each part is cooked separately and is also its own recipe, so you can pair it with other dishes in your plan.</p>
    <div className="parttabs" role="tablist" aria-label="Parts of this meal">{parts.map((p, i) => <button key={p} role="tab" aria-selected={t === i} onClick={() => setT(i)} style={col(fd.lib.dishes[p].type)}>
      <Art svg={dishPic(fd.lib.dishes[p] as any)} /><span>{fd.lib.dishes[p].name}</span></button>)}</div>
    <div className="partbody" role="tabpanel">
      <Ingredients ing={x.ing} home={home} /><Method x={x} />
      <button className="btn" onClick={e => open(<RecipeSheet id={x.id} />, e.currentTarget)}>Open {x.name} as its own recipe<Icon n="right" /></button>
    </div></div>;
}

/** How healthy one portion is: meter and score, the portion's numbers, what helps and what to watch, and how it is scored. */
function HealthBlock({ x }: { x: Dish }) {
  const { fd } = useApp(); const h = dishHealth(x, fd.lib); const [all, setAll] = useState(false); const [how, setHow] = useState(false);
  const why = h.why || []; const shown = all ? why : why.slice(0, 4);
  const stats: [string, string, boolean?][] = [['Protein', x.p + ' g', x.p >= 12], ['Fibre', x.f + ' g', x.f >= 5], ['Carbs', x.c + ' g'], ...(x.kcal ? [['Energy', x.kcal + ' kcal'] as [string, string]] : [])];
  return <div className={'sec healthsec hs-l' + h.level}>
    <div className="hs-top"><h3>How healthy</h3><span className="hs-score" aria-label={`Score ${h.score} out of 100`}><b>{h.score}</b>/100</span></div>
    <HealthMeter h={h} size="lg" />
    <div className="hs-stats" aria-label="In one portion">{stats.map(([k, v, good]) => <span key={k} className={good ? 'good' : ''}><b>{v}</b><small>{k}</small></span>)}</div>
    {!!why.length && <ul className="hs-why">{shown.map(w => <li key={w.t} className={w.up ? 'up' : 'down'}><i aria-hidden="true">{w.up ? '✓' : '!'}</i><span><b>{w.t}</b><small>{w.d}</small></span></li>)}</ul>}
    <div className="hs-foot">{why.length > 4 && <button className="linkbtn" onClick={() => setAll(!all)}>{all ? 'Show less' : `${why.length - 4} more`}</button>}
      <button className="linkbtn" aria-expanded={how} onClick={() => setHow(!how)}><Icon n="info" />How we score</button></div>
    {how && <p className="note">{HEALTH_HELP}</p>}
  </div>;
}
