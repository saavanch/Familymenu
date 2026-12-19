// Scan a shopping bill: photo (camera or gallery) → reading animation → food items appear and drop into the pantry one by one.
// New products keep getting their photo and health details in the background; the family is notified when that is done.
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useApp } from '../App';
import { callFn } from '../lib/supabase';
import { pickPhoto, uploadFamilyPhoto } from '../lib/upload';
import { billParts } from '../lib/billcam';
import { BillCamera } from './BillCamera';
import { rupees } from '../lib/extras';
import { CloseBtn, Icon, useSheet } from '../lib/ui';
import { addStock, packLabel, ProductPic } from './Pantry';

interface BillItem { line: string; unsure?: boolean; product: string; brand: string | null; ingredient: string; count: number; pack_qty: number; unit: 'g' | 'ml' | 'pc'; qty: number; price: number; product_id: string | null; image_url: string | null; status: string }
interface Bill { store: string; date: string; skipped: number; printed_items?: number; printed_total?: number; read_total?: number; items: BillItem[] }
const READING = ['Straightening the photo…', 'Reading each line…', 'Picking out the food items…', 'Matching brands and pack sizes…', 'Working out the prices…'];
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s;

export function BillScanSheet() {
  const { fd, fid, uid } = useApp(); const qc = useQueryClient(); const { close } = useSheet();
  const [stage, setStage] = useState<'pick' | 'reading' | 'adding' | 'done' | 'error'>('pick');
  const [img, setImg] = useState(''); const [msg, setMsg] = useState(0); const [err, setErr] = useState('');
  const [cam, setCam] = useState(false); const [nParts, setNParts] = useState(1);
  const [bill, setBill] = useState<Bill | null>(null); const [shown, setShown] = useState(0); const [added, setAdded] = useState(0);
  const alive = useRef(true); useEffect(() => () => { alive.current = false; if (img) URL.revokeObjectURL(img) }, []);
  useEffect(() => { if (stage !== 'reading') return; const t = setInterval(() => setMsg(m => (m + 1) % READING.length), 1800); return () => clearInterval(t) }, [stage]);

  async function start(from: 'camera' | 'gallery') { if (from === 'camera') return setCam(true); const file = await pickPhoto(from); if (file) process([file]) }
  /** Photos or camera parts → crop to the bill, cut long bills into readable parts → read → items drop into the pantry. */
  async function process(srcs: (Blob | HTMLCanvasElement)[]) {
    setCam(false); if (!srcs.length) return; const first = srcs[0];
    setImg(first instanceof HTMLCanvasElement ? first.toDataURL('image/jpeg', .6) : URL.createObjectURL(first)); setStage('reading'); setErr('');
    try {
      const blobs = (await Promise.all(srcs.map(x => billParts(x)))).flat().slice(0, 8); setNParts(blobs.length);
      const paths = await Promise.all(blobs.map((b, i) => uploadFamilyPhoto(fid, new File([b], `bill-${i}.jpg`, { type: 'image/jpeg' }), 'scan', 2000)));
      const b = await callFn<Bill>('scan-bill', { family_id: fid, paths });
      if (!alive.current) return; setBill(b); setStage('adding');
      // items appear one by one, then each goes into the pantry
      for (let i = 0; i < b.items.length; i++) { await new Promise(r => setTimeout(r, 220)); if (!alive.current) return; setShown(i + 1) }
      for (let i = 0; i < b.items.length; i++) { const it = b.items[i];
        if (it.qty > 0) await addStock(fid, uid, fd, [{ n: it.ingredient, u: it.unit, q: it.qty }]).catch(() => { });
        if (!alive.current) return; setAdded(i + 1); await new Promise(r => setTimeout(r, 120)) }
      await qc.invalidateQueries({ queryKey: ['family', fid] }); setStage('done');
    } catch (e) { setErr((e as Error).message || 'Could not read the bill'); setStage('error') }
  }
  const total = bill?.items.reduce((a, i) => a + i.price, 0) || 0; const fetching = bill?.items.filter(i => i.status === 'enriching').length || 0;

  return <div className="billscan"><div className="sh-top plain"><CloseBtn /><h2>Scan a shopping bill</h2></div><div className="in">
    {stage === 'pick' && <><p className="note">Take a photo of a paper bill or choose a screenshot of an app order. We'll pick out the food items, with brand, how many, pack size and price, and add them to your pantry. Soap, bags and fees are left out.</p>
      <div className="pickbig"><button className="btn p big" onClick={() => start('camera')}><Icon n="camera" />Scan with the camera</button><Gallery onPick={process} /></div>
      <ul className="tips"><li>The camera finds the bill's edges and takes the photo by itself when it is steady and sharp.</li><li>For a long bill, choose <b>Long bill</b> in the camera and move down slowly. It takes the parts for you.</li><li>From the gallery you can pick one long photo or several photos of one bill.</li></ul></>}
    {cam && <BillCamera onDone={process} onCancel={() => setCam(false)} onNoCamera={async () => { setCam(false); const f = await pickPhoto('camera'); if (f) process([f]) }} />}

    {(stage === 'reading' || stage === 'error') && <div className="scanview">
      <div className={'scanimg' + (stage === 'reading' ? ' on' : '')}>{img && <img src={img} alt="Your bill" />}<span className="beam" aria-hidden="true" /><span className="corners" aria-hidden="true"><i /><i /><i /><i /></span></div>
      {stage === 'reading' ? <p className="scanmsg" role="status" aria-live="polite"><span className="spin" aria-hidden="true" />{READING[msg]}{nParts > 1 ? ` (${nParts} parts)` : ''}</p>
        : <div className="warnbox"><b>{err}</b><div className="pickbig"><button className="btn p" onClick={() => start('camera')}><Icon n="camera" />Try again with the camera</button><Gallery onPick={process} label="Choose another photo" /></div></div>}</div>}

    {(stage === 'adding' || stage === 'done') && bill && <>
      <div className="billhead"><b>{bill.items.length} food item{bill.items.length === 1 ? '' : 's'}</b> found{bill.store ? ` from ${bill.store}` : ''}{bill.date ? `, ${new Date(bill.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
        <span className="prog" role="status" aria-live="polite">{stage === 'done' ? <><Icon n="check" />All in your pantry</> : `${added} of ${bill.items.length} added`}</span></div>
      <ul className="billitems">{bill.items.slice(0, shown).map((it, i) => <li key={i} className={i < added ? 'in' : ''} style={{ ['--i' as any]: i }}>
        <ProductPic p={{ image_url: it.image_url, name: it.product, ingredient: it.ingredient }} />
        <div className="bi"><b>{it.brand ? <span className="brand">{it.brand} </span> : null}{it.product}</b>
          <small>{it.count > 1 ? `${it.count} × ` : ''}{it.pack_qty ? packLabel(it.pack_qty, it.unit as any) : ''}{it.price ? ` · ${rupees(it.price)}` : ''}{it.status === 'enriching' ? ' · getting details…' : ''}</small>
          {it.unsure && <span className="chk"><Icon n="bell" />Check: printed as “{it.line}”</span>}</div>
        <span className="bst" aria-label={i < added ? 'Added to pantry' : 'Adding'}>{i < added ? <Icon n="check" /> : <span className="spin" />}</span></li>)}</ul>
      {stage === 'done' && <div className="billdone">
        {!!bill.printed_total && <p className={'billcheck ' + (Math.abs((bill.read_total || 0) - bill.printed_total) <= Math.max(2, bill.printed_total * .01) ? 'ok' : 'warn')}>
          {Math.abs((bill.read_total || 0) - bill.printed_total) <= Math.max(2, bill.printed_total * .01)
            ? <><Icon n="check" />Checked: every line adds up to the bill's total of {rupees(bill.printed_total)}{bill.printed_items ? ` (${bill.printed_items} lines)` : ''}.</>
            : <><Icon n="bell" />The lines read add up to {rupees(bill.read_total || 0)}, but the bill says {rupees(bill.printed_total)}. A line may have been missed: tap an item in the pantry to fix it, or scan again in better light.</>}</p>}
        {bill.items.some(i => i.unsure) && <p className="billcheck warn"><Icon n="bell" />{bill.items.filter(i => i.unsure).length} item{bill.items.filter(i => i.unsure).length === 1 ? '' : 's'} may be misread (marked Check above). Tap them in the Pantry to fix the name if needed.</p>}
        <p><b>{bill.items.length} items added to your pantry</b>{total ? ` · ${rupees(total)} spent` : ''}.{bill.skipped > 0 ? ` ${bill.skipped} other line${bill.skipped === 1 ? '' : 's'} (not food) left out.` : ''} The prices are saved, so recipe and week costs now use what you actually pay.</p>
        {fetching > 0 && <div className="fetching"><span className="spin" aria-hidden="true" /><p><b>Still finding details for {fetching} new product{fetching === 1 ? '' : 's'}.</b> We're looking up photos, health ratings and ingredients online. This can take a few minutes, so there's no need to wait here: we'll send you a notification when it's done.</p></div>}
        <div className="sh-acts col"><button className="btn p big" onClick={close}>Done</button><button className="btn" onClick={() => { setStage('pick'); setBill(null); setShown(0); setAdded(0) }}><Icon n="camera" />Scan another bill</button></div></div>}
    </>}
  </div></div>;
}

/** A real file input styled as a button (several photos of one bill can be picked together). */
function Gallery({ onPick, label = 'Choose from gallery' }: { onPick: (f: Blob[]) => void; label?: string }) {
  return <label className="btn big filebtn"><Icon n="image" />{label}<input type="file" accept="image/*" multiple aria-label={label} onChange={e => { const f = Array.from(e.target.files || []); e.target.value = ''; if (f.length) onPick(f) }} /></label>;
}
