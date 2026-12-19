// Full-screen bill camera: finds the bill's edges, waits until it is steady and in focus, then takes the photo by itself.
// A long bill that doesn't fit is taken in parts, top to bottom, with a little overlap; the reader joins them.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { findBill, moved, type Found } from '../lib/billcam';
import { Icon } from '../lib/ui';

type Tip = { text: string; tone: 'wait' | 'warn' | 'good' };
const STEADY_MS = 1100, MAX_PARTS = 6;

export function BillCamera({ onDone, onCancel, onNoCamera }: { onDone: (parts: HTMLCanvasElement[]) => void; onCancel: () => void; onNoCamera: () => void }) {
  const video = useRef<HTMLVideoElement>(null); const over = useRef<HTMLCanvasElement>(null);
  const [tip, setTip] = useState<Tip>({ text: 'Starting the camera…', tone: 'wait' }); const [parts, setParts] = useState<HTMLCanvasElement[]>([]);
  const [long, setLong] = useState(false); const [flash, setFlash] = useState(false); const [steady, setSteady] = useState(0); const [torch, setTorch] = useState<boolean | null>(null);
  const st = useRef({ last: null as Found | null, since: 0, maxSharp: 0, needMove: false, busy: false, stream: null as MediaStream | null, long: false, parts: 0, snap: null as Float32Array | null, cur: null as Float32Array | null, prev: null as Float32Array | null });
  const partsRef = useRef<HTMLCanvasElement[]>([]); st.current.long = long;

  useEffect(() => { let raf = 0, alive = true; const s = document.createElement('canvas'); const sx = s.getContext('2d', { willReadFrequently: true })!;
    (async () => {
      try { const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false });
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return } st.current.stream = stream; const v = video.current!; v.srcObject = stream; await v.play();
        const tr = stream.getVideoTracks()[0]; const caps: any = tr.getCapabilities?.() || {}; if (caps.torch) setTorch(false);
        try { await tr.applyConstraints({ advanced: [{ focusMode: 'continuous' } as any] }) } catch { /* not supported */ }
      } catch { onNoCamera(); return }
      let lastT = 0;
      const tick = (t: number) => { raf = requestAnimationFrame(tick); if (t - lastT < 120 || st.current.busy) return; lastT = t; const v = video.current; if (!v || !v.videoWidth) return;
        const k = 200 / Math.max(v.videoWidth, v.videoHeight); s.width = Math.round(v.videoWidth * k); s.height = Math.round(v.videoHeight * k); sx.drawImage(v, 0, 0, s.width, s.height);
        const id = sx.getImageData(0, 0, s.width, s.height); const g = new Float32Array(Math.ceil(id.data.length / 16)); for (let i = 0, j = 0; i < id.data.length; i += 16, j++) g[j] = .299 * id.data[i] + .587 * id.data[i + 1] + .114 * id.data[i + 2];
        st.current.prev = st.current.cur; st.current.cur = g; const f = findBill(id); draw(f); judge(f, t) };
      raf = requestAnimationFrame(tick);
    })();
    return () => { alive = false; cancelAnimationFrame(raf); st.current.stream?.getTracks().forEach(t => t.stop()) } }, []);

  // the outline drawn over the live picture, mapped to how the video is shown (cover)
  function draw(f: Found | null) { const c = over.current, v = video.current; if (!c || !v) return; const W = c.clientWidth, H = c.clientHeight; if (c.width !== W) c.width = W; if (c.height !== H) c.height = H;
    const x = c.getContext('2d')!; x.clearRect(0, 0, W, H); if (!f) return;
    const sc = Math.max(W / v.videoWidth, H / v.videoHeight), dw = v.videoWidth * sc, dh = v.videoHeight * sc, ox = (W - dw) / 2, oy = (H - dh) / 2;
    const rx = ox + f.x0 * dw, ry = oy + f.y0 * dh, rw = (f.x1 - f.x0) * dw, rh = (f.y1 - f.y0) * dh;
    const good = tipRef.current.tone === 'good'; x.lineWidth = 4; x.strokeStyle = good ? '#3ddc84' : '#ffd54a'; x.fillStyle = good ? 'rgba(61,220,132,.12)' : 'rgba(255,213,74,.08)';
    x.beginPath(); (x as any).roundRect ? (x as any).roundRect(rx, ry, rw, rh, 10) : x.rect(rx, ry, rw, rh); x.fill(); x.stroke() }
  const tipRef = useRef(tip); tipRef.current = tip;
  const say = (text: string, tone: Tip['tone']) => { if (tipRef.current.text !== text) setTip({ text, tone }) };

  function judge(f: Found | null, t: number) { const S = st.current;
    if (!f) { S.last = null; S.since = t; setSteady(0); return say('Point the camera at the bill. A darker table behind it helps.', 'warn') }
    S.maxSharp = Math.max(S.maxSharp * .995, f.sharp);
    const diff = (a: Float32Array | null, b: Float32Array | null) => { if (!a || !b || a.length !== b.length) return 99; let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length };
    // steady = the outline stays put AND the picture itself isn't sliding (matters when a long bill fills the frame)
    const still = S.last ? moved(S.last, f) < .025 && diff(S.prev, S.cur) < 7 : false; if (!still) S.since = t; S.last = f;
    // in parts mode: wait until the picture has really changed since the last part (the phone moved down)
    if (S.needMove && diff(S.snap, S.cur) > 22 && diff(S.snap, S.cur) < 99) { S.needMove = false; S.since = t }
    const fits = !f.touchTop && !f.touchBottom;
    if (S.needMove) { setSteady(0); return say(`Part ${S.parts} done. Move down to the next part and keep the last line or two of it in view.`, 'wait') }
    if (f.y1 - f.y0 < .35 && !S.long) { setSteady(0); return say('Move closer so the bill fills the frame', 'warn') }
    if (!S.long && f.touchTop && f.touchBottom) { setSteady(0); return say("This bill is too long for one photo. Move back, or tap 'Long bill' to take it in parts.", 'warn') }
    if (!S.long && !fits) { setSteady(0); return say('Move back a little so the whole bill fits', 'warn') }
    if (f.sharp < Math.max(18, S.maxSharp * .55)) { setSteady(0); return say('Hold still while the camera focuses', 'wait') }
    const p = Math.min(1, (t - S.since) / STEADY_MS); setSteady(p);
    if (p < 1) return say('Hold still…', 'good');
    capture(f) }

  async function capture(f?: Found | null) { const S = st.current, v = video.current; if (!v || S.busy || partsRef.current.length >= MAX_PARTS) return; S.busy = true; setFlash(true); setTimeout(() => setFlash(false), 180);
    navigator.vibrate?.(40);
    const W = v.videoWidth, H = v.videoHeight; const c = document.createElement('canvas');
    if (f) { const mx = .02, my = .015; const x0 = Math.max(0, f.x0 - mx) * W, y0 = Math.max(0, f.y0 - my) * H, x1 = Math.min(1, f.x1 + mx) * W, y1 = Math.min(1, f.y1 + my) * H;
      c.width = Math.round(x1 - x0); c.height = Math.round(y1 - y0); c.getContext('2d')!.drawImage(v, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height) }
    else { c.width = W; c.height = H; c.getContext('2d')!.drawImage(v, 0, 0) }
    const next = [...partsRef.current, c]; partsRef.current = next; S.parts = next.length; setParts(next); S.since = performance.now(); setSteady(0);
    if (!S.long) { finish(next); return }
    S.needMove = true; S.snap = S.cur; S.busy = false }
  function finish(p: HTMLCanvasElement[]) { st.current.stream?.getTracks().forEach(t => t.stop()); onDone(p) }
  async function toggleTorch() { const tr = st.current.stream?.getVideoTracks()[0]; if (!tr) return; try { await tr.applyConstraints({ advanced: [{ torch: !torch } as any] }); setTorch(!torch) } catch { /* no torch */ } }

  return createPortal(<div className="bcam" role="dialog" aria-label="Scan a bill with the camera">
    <video ref={video} playsInline muted />
    <canvas ref={over} className="bcam-over" aria-hidden="true" />
    {flash && <div className="bcam-flash" />}
    <div className="bcam-top"><button className="ib" onClick={() => { st.current.stream?.getTracks().forEach(t => t.stop()); onCancel() }} aria-label="Close the camera"><Icon n="x" /></button>
      <div className="seg" role="group" aria-label="Bill length"><button aria-pressed={!long} onClick={() => setLong(false)}>Short bill</button><button aria-pressed={long} onClick={() => setLong(true)}>Long bill</button></div>
      {torch !== null ? <button className="ib" onClick={toggleTorch} aria-pressed={!!torch} aria-label="Torch"><Icon n="sparkle" /></button> : <span style={{ width: 44 }} />}</div>
    <div className={'bcam-tip ' + tip.tone} role="status" aria-live="polite">{tip.text}</div>
    <div className="bcam-bottom">
      {long && <div className="bcam-parts">{parts.map((p, i) => <span key={i} className="thumb"><img src={p.toDataURL('image/jpeg', .5)} alt={'Part ' + (i + 1)} /><b>{i + 1}</b></span>)}
        {!parts.length && <span className="hint">Start at the top of the bill. Parts are taken by themselves as you move down.</span>}</div>}
      <div className="bcam-row"><span style={{ width: 96 }} />
        <button className="shutter" onClick={() => capture(st.current.last)} aria-label={long ? `Take part ${parts.length + 1}` : 'Take the photo'} style={{ ['--p' as any]: steady }}><i /></button>
        {long && parts.length ? <button className="btn p" onClick={() => finish(parts)}>Done ({parts.length})</button> : <span style={{ width: 96 }} />}</div>
      <p className="bcam-note">{long ? 'Long bill: hold the phone over the top part first, then move down. Keep a line or two of overlap.' : 'The photo is taken by itself when the bill is steady and sharp. You can also tap the button.'}</p>
    </div>
  </div>, document.body);
}
