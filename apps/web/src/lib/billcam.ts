// Finding the bill in a picture, judging focus and steadiness, and cutting long bills into readable parts.
// Everything runs on the phone, on small copies of the frame, so it is quick and nothing is sent anywhere.

export interface Found { x0: number; y0: number; x1: number; y1: number; area: number; touchTop: boolean; touchBottom: boolean; sharp: number }

/** Looks for the bill (the large, light, low-colour area) in a small frame. Coordinates are 0..1 of the frame. */
export function findBill(img: ImageData): Found | null {
  const { width: w, height: h, data } = img; const lum = new Float32Array(w * h); const paper = new Uint8Array(w * h);
  let sum = 0; for (let i = 0; i < w * h; i++) { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; const l = .299 * r + .587 * g + .114 * b; lum[i] = l; sum += l }
  // paper is bright and nearly grey; the threshold follows the light in the room
  const sorted = Array.from(lum).sort((a, b) => a - b); const p90 = sorted[Math.floor(sorted.length * .9)];
  const t = Math.max(110, Math.min(p90 - 35, 200)); let n = 0;
  for (let i = 0; i < w * h; i++) { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; const sat = Math.max(r, g, b) - Math.min(r, g, b); if (lum[i] > t && sat < 60) { paper[i] = 1; n++ } }
  if (n < w * h * .06) return null;
  const longestRun = (f: (k: number) => number, len: number, min: number): [number, number] => { let best: [number, number] = [0, -1], s = -1;
    for (let k = 0; k <= len; k++) { const on = k < len && f(k) >= min; if (on && s < 0) s = k; if (!on && s >= 0) { if (k - 1 - s > best[1] - best[0]) best = [s, k - 1]; s = -1 } } return best };
  const colF = (x: number) => { let c = 0; for (let y = 0; y < h; y++) c += paper[y * w + x]; return c / h };
  const [cx0, cx1] = longestRun(colF, w, .2); if (cx1 - cx0 < w * .12) return null;
  // never cut into the bill: shaded or creased parts of a long receipt look less like paper, so take the outermost
  // rows and columns that still have some paper rather than the single brightest stretch
  const rowF = (y: number) => { let c = 0; for (let x = cx0; x <= cx1; x++) c += paper[y * w + x]; return c / (cx1 - cx0 + 1) };
  let y0 = 0, y1 = h - 1; while (y0 < h - 1 && rowF(y0) < .18) y0++; while (y1 > y0 && rowF(y1) < .18) y1--;
  if (y1 - y0 < h * .15) return null;
  const colIn = (x: number) => { let c = 0; for (let y = y0; y <= y1; y++) c += paper[y * w + x]; return c / (y1 - y0 + 1) };
  let x0 = 0, x1 = w - 1; while (x0 < w - 1 && colIn(x0) < .12) x0++; while (x1 > x0 && colIn(x1) < .12) x1--;
  // focus: how strong the fine detail (printed text) is inside the bill
  let acc = 0, acc2 = 0, m = 0;
  for (let y = Math.max(1, y0 + 1); y < Math.min(h - 1, y1); y += 1) for (let x = Math.max(1, x0 + 1); x < Math.min(w - 1, x1); x += 1) {
    const i = y * w + x; const lap = 4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - w] - lum[i + w]; acc += lap; acc2 += lap * lap; m++ }
  const mean = m ? acc / m : 0; const sharp = m ? acc2 / m - mean * mean : 0;
  return { x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h, area: (x1 - x0) * (y1 - y0) / (w * h), touchTop: y0 <= 1, touchBottom: y1 >= h - 2, sharp };
}
/** How far the bill moved between two looks (0 = still). */
export const moved = (a: Found, b: Found) => Math.max(Math.abs(a.x0 - b.x0), Math.abs(a.x1 - b.x1), Math.abs(a.y0 - b.y0), Math.abs(a.y1 - b.y1));

export const loadImage = (blob: Blob) => new Promise<HTMLImageElement>((ok, bad) => { const u = URL.createObjectURL(blob); const im = new Image(); im.onload = () => { ok(im); setTimeout(() => URL.revokeObjectURL(u), 1000) }; im.onerror = bad; im.src = u });
const toBlob = (c: HTMLCanvasElement, q = .88) => new Promise<Blob>((ok, bad) => c.toBlob(b => b ? ok(b) : bad(new Error('could not prepare the photo')), 'image/jpeg', q));

/** Crops a photo to the bill (when one is found), then cuts a long bill into overlapping, near-square parts so the text stays big enough to read. */
export async function billParts(src: Blob | HTMLCanvasElement, maxW = 1600): Promise<Blob[]> {
  const im: CanvasImageSource & { width: number; height: number } = src instanceof HTMLCanvasElement ? src : await loadImage(src);
  const W = (im as any).naturalWidth || im.width, H = (im as any).naturalHeight || im.height;
  // find the bill on a small copy
  const sc = Math.min(1, 220 / Math.max(W, H)); const s = document.createElement('canvas'); s.width = Math.round(W * sc); s.height = Math.round(H * sc);
  const sx = s.getContext('2d', { willReadFrequently: true })!; sx.drawImage(im, 0, 0, s.width, s.height); const f = findBill(sx.getImageData(0, 0, s.width, s.height));
  let cx = 0, cy = 0, cw = W, ch = H;
  if (f && f.area > .08) { const mx = .03 * W, my = .02 * H; cx = Math.max(0, f.x0 * W - mx); cy = Math.max(0, f.y0 * H - my); cw = Math.min(W - cx, (f.x1 - f.x0) * W + 2 * mx); ch = Math.min(H - cy, (f.y1 - f.y0) * H + 2 * my) }
  // tighten left and right to where the printed text is (a silver laptop or white table next to the bill is light too, but has no text)
  { const th = 400, tw = Math.max(40, Math.round(cw * th / ch)); const t = document.createElement('canvas'); t.width = tw; t.height = th; const tx = t.getContext('2d', { willReadFrequently: true })!;
    tx.drawImage(im, cx, cy, cw, ch, 0, 0, tw, th); const d = tx.getImageData(0, 0, tw, th).data; const col = new Float32Array(tw - 1);
    for (let y = 0; y < th; y++) for (let x = 0; x < tw - 1; x++) { const i = (y * tw + x) * 4; col[x] += Math.abs(d[i] - d[i + 4]) }
    const sorted = Array.from(col).sort((a, b) => a - b); const lim = sorted[Math.floor(sorted.length * .98)] * .3; const gapMax = Math.max(3, Math.round(tw / 40));
    let best: [number, number] = [0, tw - 2], bl = -1, st = -1, gap = 0, last = 0;
    for (let k = 0; k <= col.length; k++) { const on = k < col.length && col[k] > lim;
      if (on) { if (st < 0) st = k; gap = 0; last = k } else if (st >= 0) { gap++; if (gap > gapMax || k === col.length) { if (last - st > bl) { bl = last - st; best = [st, last] } st = -1; gap = 0 } } }
    if (bl > tw * .25) { const pad = (best[1] - best[0]) * .04; const nx0 = cx + Math.max(0, best[0] - pad) / tw * cw, nx1 = cx + Math.min(tw, best[1] + 1 + pad) / tw * cw; cw = nx1 - nx0; cx = nx0 } }
  const ratio = ch / cw, n = ratio > 1.25 ? Math.ceil((ratio - .1) / .95) : 1, ov = n > 1 ? .1 : 0;
  const partH = n > 1 ? ch / (n - (n - 1) * ov) : ch; const out: Blob[] = [];
  for (let i = 0; i < n; i++) { const y = cy + i * partH * (1 - ov); const hh = Math.min(partH, cy + ch - y); const k = Math.min(1, maxW / cw);
    const c = document.createElement('canvas'); c.width = Math.round(cw * k); c.height = Math.round(hh * k); const x = c.getContext('2d')!;
    x.imageSmoothingQuality = 'high'; x.drawImage(im, cx, y, cw, hh, 0, 0, c.width, c.height); out.push(await toBlob(c)) }
  return out;
}
