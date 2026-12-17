// @ts-nocheck -- generated SVG strings; kept as plain JS for speed
/* Family Menu art v2: detailed, glossy 3D-style vector illustrations.
   Each dish gets its own vessel (bowl, steel katori, iron kadai, clay handi, plate, banana leaf),
   the pieces that are actually in it (from its ingredients), garnish and side items.
   Recipes people add are illustrated automatically from their name, type and ingredients. */

let ART_N = 0;
const H = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 };
const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) };
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)) };
const lt = (c, t) => mix(c, '#ffffff', t), dk = (c, t) => mix(c, '#1a0e05', t);
const hsl = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return toHex([f(0) * 255, f(8) * 255, f(4) * 255]) };
const rng = seed => { let a = seed >>> 0 || 1; return () => { a = Math.imul(a ^ a >>> 15, a | 1); a ^= a + Math.imul(a ^ a >>> 7, a | 61); return ((a ^ a >>> 14) >>> 0) / 4294967296 } };
const f1 = n => n.toFixed(1);

const FOOD = [
  [/butter chicken|makhani|lababdar|butter masala|tikka/, '#e3672c'], [/palak|moringa|methi|pudina|mint|green chutney|bhindi|okra|beans|drumstick|koveka|ivy|thoran/, '#5c9e3c'],
  [/dal makhani/, '#6e2e1c'], [/rajma/, '#8a2f22'], [/kadala|sookh|kala chana/, '#7a3f22'], [/choley|chole/, '#a8592a'], [/chicken curry|kori/, '#b8451f'], [/chicken masala|varavu|soya/, '#8f3d1d'],
  [/fish/, '#cc4a1f'], [/egg roast/, '#a9471f'], [/egg|omlette|omelette|french toast/, '#eab43c'],
  [/rasam|saar|tomato|pizza sauce/, '#d6432b'], [/schezwan/, '#c42f1c'], [/sweet chutney|tamarind|pulinkari/, '#6b3018'], [/puli/, '#9a5a2a'], [/curd|raita|avial|kootu|buttermilk/, '#f1e8cf'],
  [/beetroot/, '#a3214a'], [/mango/, '#e7b82f'], [/lemon rice/, '#f2cf3f'], [/biriyani|biryani/, '#e3a548'], [/fried rice/, '#d9b469'], [/pulao|pulav|jeera rice|ghee rice/, '#f4ead0'],
  [/steamed rice|^rice$/, '#fbf8ef'], [/dosa|chila|parantha|paratha|roti|chappati|chapati|poori|kayada|uttappam|pav|toast|appam|aapam/, '#d9a55b'], [/idli|idiyappam|puttu|kadambu|neer/, '#f6f1e6'],
  [/poha|avil/, '#efd166'], [/upma|rava|semiya/, '#efe0b4'], [/daliya/, '#d8b479'], [/oats|corn flakes/, '#e6d3ad'], [/khichdi|parip|sambar|dal/, '#e8b42a'], [/sprout|green gram/, '#9cc95a'], [/corn/, '#f4c540'],
  [/popcorn|makhana|charmuri|puffed/, '#fbeecb'], [/aloo|potato|tikki|cajun/, '#e3a94b'], [/paneer|kadai/, '#e7963d'], [/maggi|noodle/, '#efc65a'], [/burger|sandwich|bread|garlic/, '#d8a45c'],
  [/bottle gourd|lauki/, '#b9cf7a'], [/tapioca|arbi|colocasia/, '#ead9b5'], [/jackfruit/, '#e9b13a'], [/papaya/, '#9cc95a'], [/banana/, '#d9c24a'], [/mixture|pakoda|fry|chaat|puri|papdi/, '#d98b34']];
const foodColor = (name, hue) => { const n = name.toLowerCase(); for (const [re, c] of FOOD) if (re.test(n)) return c; return hsl(hue, 58, 52) };
const GLAZE = ['#3f8f8b', '#d06a3f', '#f1ebdf', '#3b6fb0', '#e9b949', '#7a5ea8', '#5b8a3a', '#e6e2d6'];

function defs(u, c, glaze) {
  return `<defs>
<radialGradient id="${u}f" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="${lt(c, .4)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${dk(c, .3)}"/></radialGradient>
<linearGradient id="${u}b" x1="0" y1="0" x2="1" y2=".9"><stop offset="0" stop-color="${lt(glaze, .4)}"/><stop offset=".45" stop-color="${glaze}"/><stop offset="1" stop-color="${dk(glaze, .42)}"/></linearGradient>
<linearGradient id="${u}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lt(glaze, .6)}"/><stop offset="1" stop-color="${lt(glaze, .12)}"/></linearGradient>
<linearGradient id="${u}st" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".35" stop-color="#c3cad0"/><stop offset=".6" stop-color="#eef1f3"/><stop offset="1" stop-color="#8b959d"/></linearGradient>
<linearGradient id="${u}ir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a5a5c"/><stop offset=".5" stop-color="#2a2a2c"/><stop offset="1" stop-color="#121214"/></linearGradient>
<linearGradient id="${u}cl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e08a5a"/><stop offset=".5" stop-color="#b8532d"/><stop offset="1" stop-color="#7a2f17"/></linearGradient>
<linearGradient id="${u}lf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fc34f"/><stop offset=".6" stop-color="#3f8f2f"/><stop offset="1" stop-color="#2a6a20"/></linearGradient>
<linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="${u}s" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#2a1a08" stop-opacity=".3"/><stop offset="1" stop-color="#2a1a08" stop-opacity="0"/></radialGradient></defs>`;
}
const shadow = (u, cx = 60, cy = 106, rx = 46) => `<ellipse class="a-sh" cx="${cx}" cy="${cy}" rx="${rx}" ry="7" fill="url(#${u}s)"/>`;
const steamP = `<g class="a-steam" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" opacity=".38"><path d="M46 34c-6-7 6-11 0-19"/><path d="M60 30c-6-7 6-11 0-19"/><path d="M74 34c-6-7 6-11 0-19"/></g>`;
const gloss = (u, d, o = .8) => `<path class="a-gl" d="${d}" fill="url(#${u}g)" opacity="${o}"/>`;

const T = {
  cube: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 30 - 15)})"><path d="M0 -4.5 L5.5 -1.8 L0 1 L-5.5 -1.8Z" fill="${lt(c, .45)}"/><path d="M-5.5 -1.8 L0 1 L0 6.5 L-5.5 3.7Z" fill="${c}"/><path d="M5.5 -1.8 L0 1 L0 6.5 L5.5 3.7Z" fill="${dk(c, .18)}"/><path d="M-3 -2 L0 -3.4" stroke="#fff" stroke-width="1" opacity=".7" stroke-linecap="round"/></g>`,
  piece: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 60 - 30)})"><path d="M-7 1 Q-7 -5 -1 -5.5 Q7 -6 7.5 0 Q7.5 5 1 5 Q-7 6 -7 1Z" fill="${dk(c, .1)}"/><path d="M-6 0 Q-5.5 -4.5 -1 -4.6 Q5.5 -5 6 -.8 Q5 3 0 3.2 Q-6 3.5 -6 0Z" fill="${c}"/><ellipse cx="-2" cy="-2.6" rx="2.6" ry="1.1" fill="#fff" opacity=".55"/></g>`,
  bean: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 180)})"><path d="M-4 0 Q-4 -2.6 -1 -2.4 Q0 -1 1 -2.4 Q4 -2.6 4 0 Q4 2.6 0 2.6 Q-4 2.6 -4 0Z" fill="${c}"/><ellipse cx="-1.6" cy="-.9" rx="1.2" ry=".6" fill="#fff" opacity=".55"/></g>`,
  ball: (x, y, c) => `<g transform="translate(${f1(x)} ${f1(y)})"><circle r="3" fill="${c}"/><circle cx="-1" cy="-1.1" r="1" fill="#fff" opacity=".55"/></g>`,
  dot: (x, y, c) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.1" fill="${c}"/>`,
  cori: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 360)})" fill="#3e9a35"><circle cx="0" cy="-1.6" r="1.5"/><circle cx="-1.6" cy=".8" r="1.5"/><circle cx="1.6" cy=".8" r="1.5"/><circle r=".8" fill="#7fd06b"/></g>`,
  cleaf: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 180)})"><ellipse rx="5" ry="1.9" fill="#2f7a2a"/><path d="M-4.5 0 H4.5" stroke="#5fae4f" stroke-width=".7"/></g>`,
  ring: (x, y) => `<g transform="translate(${f1(x)} ${f1(y)})"><circle r="3.4" fill="#4e9a32"/><circle r="2.2" fill="#c9e49a"/><circle cx="0" cy="-1" r=".5" fill="#fff"/><circle cx="1" cy=".5" r=".5" fill="#fff"/><circle cx="-1" cy=".5" r=".5" fill="#fff"/></g>`,
  egg: (x, y) => `<g transform="translate(${f1(x)} ${f1(y)})"><ellipse rx="8" ry="5.6" fill="#fbf7ee"/><ellipse rx="8" ry="5.6" fill="none" stroke="#d9cdb4" stroke-width=".7"/><circle r="3.3" fill="#f2b11d"/><circle cx="-1" cy="-1" r="1.1" fill="#ffe27a"/></g>`,
  swirl: (x, y) => `<path d="M${f1(x - 10)} ${f1(y)} q5 -5 10 0 t10 0 q-4 4 -9 1" fill="none" stroke="#fff8ec" stroke-width="2.4" stroke-linecap="round" opacity=".92"/>`,
  chilli: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 90 - 45)})"><path d="M-6 0 Q0 -3 6 -1 Q1 2 -6 0Z" fill="#d72a1c"/><path d="M-6 0 l-2 -1.5" stroke="#3f8f2f" stroke-width="1.4" stroke-linecap="round"/></g>`,
  gchilli: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 90 - 45)})"><path d="M-6 0 Q0 -3 6 -1 Q1 2 -6 0Z" fill="#4e9a32"/></g>`,
  stick: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(-50 + r() * 100)})"><rect x="-1.8" y="-12" width="3.6" height="13" rx="1.6" fill="#5d8f2e"/><path d="M-.6 -11 V0" stroke="#8fc65a" stroke-width=".8"/></g>`,
  cashew: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 360)})"><path d="M-3.5 -1 Q0 -4 3.5 -1 Q2 0 0 -1.4 Q-2 0 -3.5 -1Z" fill="#f0d7a8" stroke="#c99b5a" stroke-width=".5"/></g>`,
  peanut: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 360)})"><ellipse rx="2.2" ry="1.5" fill="#c98f52"/><ellipse cx="-.6" cy="-.5" rx=".7" ry=".4" fill="#f2c993"/></g>`,
  grain: (x, y, c, r) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="1.9" ry=".75" fill="${c}" transform="rotate(${f1(r() * 180)} ${f1(x)} ${f1(y)})"/>`,
  pea: (x, y) => `<g><circle cx="${f1(x)}" cy="${f1(y)}" r="1.9" fill="#55a83a"/><circle cx="${f1(x - .6)}" cy="${f1(y - .6)}" r=".6" fill="#b9ea8a"/></g>`,
  carrot: (x, y, c, r) => `<rect x="${f1(x - 1.6)}" y="${f1(y - 1.6)}" width="3.2" height="3.2" rx=".6" fill="#f07b1f" transform="rotate(${f1(r() * 90)} ${f1(x)} ${f1(y)})"/>`,
  kernel: (x, y) => `<g><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="1.8" ry="1.5" fill="#f5c62a"/><ellipse cx="${f1(x - .5)}" cy="${f1(y - .5)}" rx=".6" ry=".4" fill="#fff1a8"/></g>`,
  tomato: (x, y, c, r) => `<path d="M${f1(x - 2.6)} ${f1(y)} q2.6 -3.4 5.2 0 q-2.6 2.2 -5.2 0z" fill="#e0402c" transform="rotate(${f1(r() * 180)} ${f1(x)} ${f1(y)})"/>`,
  onion: (x, y, c, r) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="4.4" ry="2.2" fill="none" stroke="${c || '#d98aa8'}" stroke-width="1.3" transform="rotate(${f1(r() * 40 - 20)} ${f1(x)} ${f1(y)})"/>`,
  cap: (x, y, c, r) => `<path d="M${f1(x - 4)} ${f1(y)} q4 -4 8 0 l-1.4 1.4 q-2.6 -2 -5.2 0z" fill="#3f9a3c" transform="rotate(${f1(r() * 180)} ${f1(x)} ${f1(y)})"/>`,
  flake: (x, y, c, r) => `<rect x="${f1(x - 1.4)}" y="${f1(y - .5)}" width="2.8" height="1" rx=".4" fill="#fffdf6" transform="rotate(${f1(r() * 180)} ${f1(x)} ${f1(y)})"/>`,
  sprout: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 360)})"><ellipse rx="2.2" ry="1.6" fill="#7fbf4a"/><path d="M1.8 0 q3 1 4 3" stroke="#f4ecd6" stroke-width=".9" fill="none" stroke-linecap="round"/></g>`,
  fish: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 40 - 20)})"><rect x="-8" y="-4" width="16" height="8" rx="3.5" fill="#e8c08e"/><rect x="-8" y="-4" width="16" height="3" rx="1.5" fill="#8a5a3a"/><ellipse cx="-3" cy="1" rx="3" ry="1" fill="#fff" opacity=".5"/></g>`,
  bslice: (x, y) => `<g transform="translate(${f1(x)} ${f1(y)})"><ellipse rx="3.8" ry="2.6" fill="#fbf1c6" stroke="#e9d68a" stroke-width=".6"/><circle r=".9" fill="#d9c27a"/></g>`,
  noodle: (x, y, c, r) => `<path d="M${f1(x - 8)} ${f1(y)} q2 -3 4 0 t4 0 t4 0 t4 0" fill="none" stroke="#f5d36a" stroke-width="1.6" stroke-linecap="round" transform="rotate(${f1(r() * 60 - 30)} ${f1(x)} ${f1(y)})"/>`,
  puff: (x, y, c) => `<g><circle cx="${f1(x)}" cy="${f1(y)}" r="3.6" fill="${c}"/><circle cx="${f1(x - 1.2)}" cy="${f1(y - 1.2)}" r="1.2" fill="#fff" opacity=".7"/></g>`,
  bit: (x, y, c, r) => `<rect x="${f1(x - 2)}" y="${f1(y - 1)}" width="4" height="2" rx=".8" fill="${c}" transform="rotate(${f1(r() * 180)} ${f1(x)} ${f1(y)})"/>`,
  baton: (x, y, c, r) => `<rect x="${f1(x - 5)}" y="${f1(y - 1.3)}" width="10" height="2.6" rx="1" fill="${c}" transform="rotate(${f1(r() * 180)} ${f1(x)} ${f1(y)})"/>`,
  mint: (x, y, c, r) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r() * 360)})"><path d="M0 0 q3 -4 7 -1 q-3 4 -7 1z" fill="#3fa03a"/><path d="M0 0 q3 -4 7 -1 q-3 4 -7 1z" transform="scale(-1 1)" fill="#5bbd4a"/></g>`,
  butter: (x, y) => `<g transform="translate(${f1(x)} ${f1(y)})"><path d="M0 -3 L5 -.8 L0 1.4 L-5 -.8Z" fill="#fff3a8"/><path d="M-5 -.8 L0 1.4 L0 3.6 L-5 1.4Z" fill="#f2d65a"/><path d="M5 -.8 L0 1.4 L0 3.6 L5 1.4Z" fill="#e3c03a"/></g>`
};
const PIECES = [
  [/paneer/, 'cube', '#fbf6e6'], [/chicken/, 'piece', '#a8521f'], [/fish/, 'fish'], [/^eggs?$/, 'egg'], [/potato|aloo/, 'cube', '#f0c14a'], [/kabuli/, 'ball', '#e0b073'], [/kala chana|chana$/, 'ball', '#6e3820'],
  [/rajma/, 'bean', '#7a1f1a'], [/whole urad/, 'bean', '#3a2420'], [/soya/, 'piece', '#c98f52'], [/okra|bhindi/, 'ring'], [/drumstick/, 'stick'], [/green peas|peas/, 'pea'], [/carrot/, 'carrot'],
  [/sweet corn|corn$/, 'kernel'], [/tomato/, 'tomato'], [/onion/, 'onion'], [/capsicum/, 'cap'], [/cashew/, 'cashew'], [/peanut/, 'peanut'], [/coconut/, 'flake'], [/green gram/, 'sprout'],
  [/mixed vegetables/, 'veg'], [/beans/, 'baton', '#5c9e3c'], [/cauliflower/, 'ball', '#f4ecd6'], [/beetroot/, 'bit', '#9c1e48'], [/raw banana|plantain/, 'cube', '#e8e0a6'], [/mango/, 'cube', '#e7c43a'],
  [/colocasia|arbi|tapioca/, 'cube', '#efe2c2'], [/bottle gourd|chow chow|ivy gourd|papaya|jackfruit/, 'cube', '#c9df8a'], [/mint/, 'mint'], [/coriander leaves|methi|moringa|spinach|palak/, 'cori'],
  [/curry leaves/, 'cleaf'], [/green chilli/, 'gchilli'], [/red chill/, 'chilli'], [/noodles/, 'noodle'], [/makhana/, 'puff', '#fbf6ea'], [/puffed rice/, 'grain', '#fff8e8'], [/banana$/, 'bslice'], [/mushroom/, 'piece', '#d9c3a0']];
function piecesFrom(ing) {
  const out = []; for (const i of ing || []) { const n = (i.n || '').toLowerCase(); const m = PIECES.find(([re]) => re.test(n)); if (m && !out.some(o => o[0] === m[1] && o[1] === m[2])) out.push([m[1], m[2]]) } return out;
}
function scatter(r, items, cx, cy, rx, ry) {
  const pts = []; for (const [kind, col, n] of items) for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * .86; pts.push([cy + Math.sin(a) * ry * d, kind, cx + Math.cos(a) * rx * d, col]) }
  pts.sort((a, b) => a[0] - b[0]);
  return pts.map(([y, kind, x, col]) => kind === 'veg' ? T.bit(x, y, ['#f07b1f', '#55a83a', '#f4c540', '#9c1e48'][Math.floor(r() * 4)], r) : (T[kind] || T.dot)(x, y, col || '#7a4a2a', r)).join('');
}
const COUNTS = { cube: 5, piece: 5, fish: 3, egg: 2, ball: 9, bean: 10, ring: 7, stick: 3, pea: 6, carrot: 5, kernel: 9, tomato: 4, onion: 3, cap: 4, cashew: 4, peanut: 6, flake: 10, sprout: 12, veg: 9, baton: 6, bit: 7, mint: 2, cori: 4, cleaf: 3, gchilli: 1, chilli: 1, noodle: 6, puff: 10, grain: 14, bslice: 4 };

const V = {
  bowl: (u, sur) => `<path d="M14 60 Q16 100 60 102 Q104 100 106 60 Z" fill="url(#${u}b)"/><ellipse cx="60" cy="60" rx="46" ry="12" fill="url(#${u}r)"/>${sur}${gloss(u, 'M20 68 Q24 88 40 96 Q28 84 26 68 Z')}<ellipse class="a-spark" cx="90" cy="74" rx="5" ry="2" fill="#fff" opacity=".55" transform="rotate(-25 90 74)"/>`,
  katori: (u, sur) => `<path d="M18 60 L22 88 Q24 96 60 97 Q96 96 98 88 L102 60 Z" fill="url(#${u}st)"/><ellipse cx="60" cy="60" rx="42" ry="11" fill="#e9edf0"/><ellipse cx="60" cy="60" rx="42" ry="11" fill="none" stroke="#a9b2b9" stroke-width="1.2"/>${sur}<path d="M26 66 L29 86" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>`,
  kadai: (u, sur) => `<ellipse cx="9" cy="62" rx="7" ry="4" fill="none" stroke="#2a2a2c" stroke-width="3.2"/><ellipse cx="111" cy="62" rx="7" ry="4" fill="none" stroke="#2a2a2c" stroke-width="3.2"/><path d="M10 60 Q16 96 60 98 Q104 96 110 60 Z" fill="url(#${u}ir)"/><ellipse cx="60" cy="60" rx="50" ry="13" fill="#3c3c3e"/><ellipse cx="60" cy="61" rx="47" ry="11.5" fill="#1d1d1f"/>${sur}<path d="M20 70 Q26 88 44 94" stroke="#8a8a8e" stroke-width="2.5" fill="none" opacity=".6" stroke-linecap="round"/>`,
  handi: (u, sur) => `<path d="M24 58 Q6 74 18 92 Q34 108 60 108 Q86 108 102 92 Q114 74 96 58 Z" fill="url(#${u}cl)"/><path d="M14 84 Q60 98 106 84" stroke="#f3d6a8" stroke-width="2.4" fill="none" opacity=".75"/><path d="M16 90 Q60 104 104 90" stroke="#7a2f17" stroke-width="1.4" fill="none" opacity=".6"/><ellipse cx="60" cy="58" rx="38" ry="10" fill="#c8693f"/><ellipse cx="60" cy="58" rx="38" ry="10" fill="none" stroke="#e8a27a" stroke-width="2"/>${sur}${gloss(u, 'M24 70 Q22 88 36 98 Q28 86 30 70 Z', .55)}`,
  plate: (u, sur) => `<ellipse cx="60" cy="84" rx="54" ry="17" fill="url(#${u}b)"/><ellipse cx="60" cy="81" rx="49" ry="13.5" fill="url(#${u}r)"/>${sur}`,
  leaf: (u, sur) => `<path d="M4 84 Q20 64 60 66 Q102 64 116 80 Q104 100 60 102 Q16 102 4 84 Z" fill="url(#${u}lf)"/><path d="M6 84 Q60 80 114 80" stroke="#b9e58a" stroke-width="1.6" fill="none"/>${[20, 34, 48, 62, 76, 90, 104].map(x => `<path d="M${x} 82 L${x - 6} 71 M${x} 82 L${x - 4} 96" stroke="#9fd471" stroke-width=".7" opacity=".7"/>`).join('')}${sur}`
};
function surface(u, c, r, pieces, opt = {}) {
  const rx = opt.rx || 40, ry = rx / 4.3;
  const sur = `<ellipse cx="60" cy="61" rx="${rx}" ry="${f1(ry)}" fill="url(#${u}f)"/>` + (opt.thin ? `<ellipse cx="60" cy="61" rx="${rx}" ry="${f1(ry)}" fill="${c}" opacity=".35"/>` : '');
  const oil = opt.oil ? `<ellipse cx="44" cy="58" rx="9" ry="2" fill="${lt(c, .3)}" opacity=".8"/><ellipse cx="74" cy="63" rx="6" ry="1.4" fill="${lt(c, .3)}" opacity=".7"/>` : '';
  return sur + oil + scatter(r, pieces, 60, 60, rx - 4, ry - 1.5) + (opt.swirl ? T.swirl(56, 58) : '');
}
function mound(u, c, r, pieces, grains) {
  return `<path d="M20 62 Q24 24 60 22 Q96 24 100 62 Z" fill="url(#${u}f)"/>${scatter(r, [['grain', grains, 40]], 60, 44, 30, 15)}${scatter(r, pieces, 60, 46, 26, 13)}${gloss(u, 'M34 48 Q40 30 56 28 Q44 36 40 50 Z')}`;
}
function pile(u, c, r, pieces) {
  return `<path d="M18 62 Q26 36 60 34 Q94 36 102 62 Z" fill="url(#${u}f)"/>${scatter(r, [['bit', lt(c, .35), 16], ['bit', dk(c, .2), 10]], 60, 50, 32, 11)}${scatter(r, pieces, 60, 50, 30, 10)}`;
}
const SIDE = {
  cup: (x, y, c) => `<g transform="translate(${x} ${y})"><path d="M-11 0 Q-10 10 0 11 Q10 10 11 0Z" fill="#cfd6db"/><ellipse rx="11" ry="3.6" fill="#eef1f3"/><ellipse rx="9" ry="2.6" fill="${c}"/><ellipse cx="-3" cy="-.6" rx="3" ry=".8" fill="#fff" opacity=".5"/></g>`,
  lemon: (x, y) => `<g transform="translate(${x} ${y})"><path d="M-8 2 Q0 -10 8 2 Z" fill="#f5e04a"/><path d="M-6.4 1.4 Q0 -7.4 6.4 1.4 Z" fill="#fff6a8"/><path d="M0 1 L0 -5 M0 1 L-3.6 -3.4 M0 1 L3.6 -3.4" stroke="#f0d63a" stroke-width=".8"/></g>`,
  onion: (x, y) => `<g transform="translate(${x} ${y})" fill="none" stroke="#c76b93" stroke-width="1.6"><ellipse rx="8" ry="3"/><ellipse rx="5" ry="1.8"/></g>`,
  chilli: (x, y) => `<g transform="translate(${x} ${y}) rotate(-20)"><path d="M-10 0 Q0 -5 10 -2 Q2 3 -10 0Z" fill="#4e9a32"/><path d="M-10 0 l-3 -2" stroke="#2f6a20" stroke-width="1.6" stroke-linecap="round"/></g>`
};

function special(kind, u, c, r) {
  const spots = (cx, cy, rx, ry, n, col = '#8a4a1a') => scatter(r, [['dot', col, n]], cx, cy, rx, ry);
  switch (kind) {
    case 'chapati': return V.plate(u, `${[0, 1, 2].map(i => `<ellipse cx="60" cy="${76 - i * 4}" rx="40" ry="11" fill="${dk(c, .18)}"/><ellipse cx="60" cy="${75 - i * 4}" rx="40" ry="11" fill="url(#${u}f)"/>`).join('')}${spots(60, 67, 34, 8, 12)}<path d="M60 67 L100 67 Q96 76 60 78 Z" fill="${dk(c, .06)}"/><path d="M60 67 L100 67" stroke="${lt(c, .5)}" stroke-width="1.2"/>${gloss(u, 'M30 64 Q44 58 60 58 Q44 62 36 68 Z')}`);
    case 'parantha': return V.plate(u, `<path d="M18 78 L58 52 L66 86 Z" fill="${dk(c, .2)}"/><path d="M20 76 L58 50 L64 82 Z" fill="url(#${u}f)"/><path d="M52 84 L82 52 L102 82 Z" fill="${dk(c, .2)}"/><path d="M54 80 L82 50 L100 79 Z" fill="url(#${u}f)"/>${spots(46, 70, 14, 10, 9)}${spots(80, 68, 12, 9, 8)}<path d="M28 74 L56 56" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>${T.butter(76, 62)}`) + SIDE.cup(96, 94, '#f6f1e2') + SIDE.chilli(26, 96);
    case 'dosa': return V.leaf(u, `<g transform="rotate(-14 60 74)"><rect x="8" y="64" width="104" height="18" rx="9" fill="${dk(c, .2)}"/><rect x="8" y="62" width="104" height="16" rx="8" fill="url(#${u}f)"/>${spots(60, 70, 48, 4, 16, '#9a5a1a')}<ellipse cx="112" cy="71" rx="3.5" ry="8.5" fill="${lt(c, .3)}"/><path d="M14 65 H104" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/></g>`) + SIDE.cup(28, 96, '#f6f1e2') + SIDE.cup(90, 98, '#5aa83f');
    case 'neer': return V.plate(u, [[34, 70, -12], [60, 64, 0], [84, 72, 12]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-18 8 L0 -14 L18 8 Q0 12 -18 8Z" fill="#efe9db"/><path d="M-16 7 L0 -12 L16 7 Q0 10 -16 7Z" fill="#fbf8f0"/>${scatter(r, [['dot', '#e5dcc6', 8]], 0, 0, 10, 6)}</g>`).join('')) + SIDE.cup(98, 96, '#f6f1e2');
    case 'uttappam': return V.plate(u, `<ellipse cx="60" cy="74" rx="40" ry="13" fill="${dk(c, .25)}"/><ellipse cx="60" cy="70" rx="40" ry="13" fill="url(#${u}f)"/>${scatter(r, [['onion', '', 5], ['tomato', '', 6], ['cori', '', 5], ['gchilli', '', 2]], 60, 69, 34, 9)}`);
    case 'chila': return V.plate(u, `<path d="M20 76 Q60 40 100 76 Z" fill="${dk(c, .2)}"/><path d="M22 74 Q60 42 98 74 Z" fill="url(#${u}f)"/>${scatter(r, [['bit', '#e0402c', 6], ['cori', '', 6], ['bit', '#d98aa8', 5]], 60, 64, 26, 8)}`) + SIDE.cup(100, 96, '#5aa83f');
    case 'omelette': return V.plate(u, `<path d="M16 76 Q56 40 96 74 Q56 86 16 76Z" fill="#e0a21c"/><path d="M18 74 Q56 42 94 72 Q56 80 18 74Z" fill="url(#${u}f)"/>${scatter(r, [['bit', '#e0402c', 6], ['cori', '', 6], ['bit', '#d98aa8', 4]], 56, 64, 26, 7)}`) + `<g transform="translate(92 88) rotate(12)"><rect x="-14" y="-12" width="28" height="24" rx="6" fill="#a8642a"/><rect x="-11" y="-9" width="22" height="18" rx="4" fill="#efcf8c"/></g>`;
    case 'appam': return V.plate(u, `<ellipse cx="60" cy="72" rx="42" ry="14" fill="#e2b46a"/><ellipse cx="60" cy="70" rx="40" ry="13" fill="#f0d79a"/>${scatter(r, [['dot', '#fbf3df', 40]], 60, 70, 36, 11)}<ellipse cx="60" cy="72" rx="20" ry="7" fill="#fbf7ee"/><ellipse cx="54" cy="70" rx="7" ry="2" fill="#fff" opacity=".8"/>`) + SIDE.cup(98, 96, '#7a3f22');
    case 'idli': return V.leaf(u, [[38, 76], [82, 76], [60, 62]].map(([x, y]) => `<ellipse cx="${x}" cy="${y + 5}" rx="17" ry="5.6" fill="#ddd3bd"/><path d="M${x - 17} ${y + 4} Q${x} ${y - 16} ${x + 17} ${y + 4} Q${x} ${y + 10} ${x - 17} ${y + 4} Z" fill="url(#${u}f)"/>${scatter(r, [['dot', '#e6dcc6', 6]], x, y - 2, 10, 4)}<ellipse cx="${x - 5}" cy="${y - 4}" rx="5" ry="2.2" fill="#fff" opacity=".8"/>`).join('')) + SIDE.cup(100, 98, '#e8902a') + SIDE.cup(22, 98, '#f6f1e2');
    case 'puttu': return V.plate(u, `<g transform="translate(48 0)"><ellipse cx="0" cy="80" rx="16" ry="5" fill="#d9cfb8"/>${[0, 1, 2, 3].map(i => `<rect x="-16" y="${40 + i * 10}" width="32" height="${i % 2 ? 4 : 10}" fill="${i % 2 ? '#fffdf6' : '#f6f1e6'}"/>`).join('')}<rect x="-16" y="34" width="32" height="46" fill="url(#${u}f)" opacity=".35"/><ellipse cx="0" cy="34" rx="16" ry="5" fill="#fffdf6"/>${scatter(r, [['flake', '', 10]], 0, 60, 14, 20)}<rect x="-12" y="38" width="5" height="38" rx="2.5" fill="#fff" opacity=".6"/></g><g transform="translate(88 78) rotate(-20)"><path d="M-14 0 Q0 14 16 -2 Q14 -4 12 -2 Q0 8 -12 -4Z" fill="#f2cf3c"/></g>`);
    case 'idiyappam': return V.plate(u, [[42, 70], [78, 70], [60, 60]].map(([x, y]) => `<ellipse cx="${x}" cy="${y + 2}" rx="17" ry="7" fill="#e4dccb"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${x - 15 + i * 3} ${y + 4} q4 -10 9 -2 t8 -1" fill="none" stroke="#fbf8f0" stroke-width="1.6" stroke-linecap="round"/>`).join('')}`).join('') + scatter(r, [['flake', '', 8]], 60, 70, 30, 6));
    case 'paniyaram': return V.kadai(u, [[40, 62], [60, 58], [80, 62], [50, 67], [70, 67]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="url(#${u}f)"/><circle cx="${x - 2}" cy="${y - 2.5}" r="2" fill="#fff" opacity=".6"/>${T.cori(x + 2, y + 1, '', r)}`).join(''));
    case 'poori': return V.plate(u, [[40, 74], [80, 74], [60, 62]].map(([x, y]) => `<ellipse cx="${x}" cy="${y + 4}" rx="18" ry="6" fill="${dk(c, .3)}"/><path d="M${x - 18} ${y + 3} Q${x - 16} ${y - 14} ${x} ${y - 14} Q${x + 16} ${y - 14} ${x + 18} ${y + 3} Q${x} ${y + 9} ${x - 18} ${y + 3}Z" fill="url(#${u}f)"/>${scatter(r, [['dot', dk(c, .3), 5]], x, y - 4, 10, 5)}<ellipse cx="${x - 6}" cy="${y - 8}" rx="5" ry="2" fill="#fff" opacity=".65"/>`).join('')) + SIDE.cup(100, 96, '#e3a94b');
    case 'pizza': return V.plate(u, `<ellipse cx="60" cy="72" rx="44" ry="15" fill="#c9782f"/><ellipse cx="60" cy="70" rx="40" ry="13" fill="#e2452c"/><ellipse cx="60" cy="69" rx="38" ry="12" fill="#f6d36a"/>${scatter(r, [['cap', '', 6], ['kernel', '', 9], ['onion', '', 4], ['ball', '#d23a2a', 6]], 60, 69, 34, 9)}<path d="M60 69 L22 64 M60 69 L82 58 M60 69 L76 81" stroke="#c9782f" stroke-width="1.2" opacity=".7"/>`);
    case 'roll': return V.plate(u, [[-14, 42, 72], [12, 74, 66]].map(([a, x, y]) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-28" y="-9" width="56" height="18" rx="9" fill="${dk(c, .15)}"/><rect x="-28" y="-9" width="56" height="15" rx="7.5" fill="url(#${u}f)"/>${scatter(r, [['dot', '#9a5a1a', 8]], 0, 0, 22, 4)}<ellipse cx="28" cy="0" rx="5" ry="9" fill="#f6efe0"/>${scatter(r, [['cube', '#fbf6e6', 2], ['cap', '', 2]], 28, 0, 3, 6)}</g>`).join('')) + SIDE.cup(18, 96, '#5aa83f');
    case 'pavbhaji': return V.plate(u, `<g transform="translate(16 18) scale(.6)">${V.katori(u, surface(u, c, r, [['cori', '', 6], ['butter', '', 1], ['onion', '', 3]], { rx: 39 }))}</g><g transform="translate(88 70)"><ellipse cx="0" cy="6" rx="16" ry="5" fill="#b56a2a"/><path d="M-16 4 Q-15 -10 0 -10 Q15 -10 16 4 Z" fill="#d99a4a"/><path d="M-14 -2 Q0 -6 14 -2" stroke="#b56a2a" stroke-width="1.2" fill="none"/><ellipse cx="-5" cy="-5" rx="5" ry="2" fill="#fff" opacity=".5"/></g><g transform="translate(90 86)"><ellipse cx="0" cy="6" rx="16" ry="5" fill="#b56a2a"/><path d="M-16 4 Q-15 -10 0 -10 Q15 -10 16 4 Z" fill="#e2a85a"/></g>`) + SIDE.onion(28, 100) + SIDE.lemon(50, 104);
    case 'sandwich': return V.plate(u, [[-8, 44, 72], [10, 76, 68]].map(([a, x, y]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-22 10 L0 -20 L22 10 Z" fill="#a8642a"/><path d="M-19 8 L0 -16 L19 8 Z" fill="#f3dca8"/><path d="M-22 10 L22 10 L22 14 L-22 14Z" fill="${c}"/><path d="M-22 13 L22 13" stroke="#6fbf4a" stroke-width="2.4"/><path d="M-22 16 L22 16 L22 20 L-22 20Z" fill="#a8642a"/><path d="M-21 16 L21 16 L21 18.6 L-21 18.6Z" fill="#f3dca8"/></g>`).join(''));
    case 'toast': return V.plate(u, [[-6, 48, 70], [8, 72, 64]].map(([a, x, y]) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-22" y="-18" width="44" height="36" rx="10" fill="#9a5a22"/><rect x="-18" y="-14" width="36" height="29" rx="7" fill="${c}"/><rect x="-18" y="-14" width="36" height="29" rx="7" fill="url(#${u}g)" opacity=".35"/></g>`).join('') + T.butter(72, 60));
    case 'ftoast': return V.plate(u, [0, 1, 2].map(i => `<g transform="translate(60 ${80 - i * 9}) rotate(${i * 7 - 7})"><rect x="-26" y="-9" width="52" height="14" rx="6" fill="#9a5a22"/><rect x="-24" y="-9" width="48" height="11" rx="5" fill="#e6a94a"/></g>`).join('') + `<path d="M48 58 q2 10 0 16 M66 60 q1 8 0 12" stroke="#d98a1c" stroke-width="3" stroke-linecap="round" fill="none" opacity=".85"/>${T.butter(60, 56)}`);
    case 'burger': return `<path d="M24 86 Q24 98 60 98 Q96 98 96 86 Z" fill="#c9883f"/><rect x="22" y="76" width="76" height="11" rx="5.5" fill="#6a3418"/><path d="M18 74 Q30 68 42 75 T66 75 T90 74 T102 76 L100 79 L20 79Z" fill="#6fbf4a"/><path d="M26 70 L94 70 L88 78 L60 74 L32 78Z" fill="#f4c540"/><rect x="24" y="66" width="72" height="6" rx="3" fill="#e0402c"/><path d="M22 68 Q22 32 60 32 Q98 32 98 68 Z" fill="url(#${u}f)"/>${scatter(r, [['grain', '#fff6d8', 12]], 60, 46, 26, 8)}${gloss(u, 'M32 56 Q36 40 54 36 Q40 44 38 58 Z')}`;
    case 'panipuri': return V.plate(u, [[36, 72], [58, 66], [80, 72], [46, 80], [70, 80], [58, 56]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="url(#${u}f)"/><ellipse cx="${x + 2}" cy="${y - 4}" rx="4" ry="2" fill="${dk(c, .45)}"/><ellipse cx="${x - 4}" cy="${y + 2}" rx="2.6" ry="1.4" fill="#fff" opacity=".6"/>`).join('')) + SIDE.cup(100, 98, '#5aa83f');
    case 'tikki': return V.plate(u, [[42, 74], [78, 74], [60, 62]].map(([x, y]) => `<ellipse cx="${x}" cy="${y + 3}" rx="16" ry="6" fill="${dk(c, .35)}"/><ellipse cx="${x}" cy="${y}" rx="16" ry="6" fill="url(#${u}f)"/>${scatter(r, [['dot', dk(c, .35), 6]], x, y, 11, 3)}`).join('') + `<path d="M30 66 q10 -4 18 2 t20 -2 t18 4" stroke="#5aa83f" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M34 72 q12 -3 22 2 t22 -2" stroke="#7a2f17" stroke-width="2.2" fill="none" stroke-linecap="round"/>`);
    case 'fritters': return V.plate(u, [[40, 72, -20], [64, 66, 10], [82, 76, -5], [56, 80, 25]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-14 2 Q-12 -9 0 -9 Q14 -8 14 2 Q12 7 0 7 Q-12 7 -14 2Z" fill="url(#${u}f)"/>${scatter(r, [['dot', dk(c, .4), 7], ['dot', lt(c, .5), 5]], 0, -1, 10, 5)}</g>`).join('')) + SIDE.cup(100, 98, '#5aa83f');
    case 'garlicbread': return V.plate(u, [[36, 72, -12], [60, 66, 0], [84, 72, 12]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-12 12 Q-14 -10 0 -14 Q14 -10 12 12 Z" fill="#a8642a"/><path d="M-9 10 Q-11 -7 0 -11 Q11 -7 9 10 Z" fill="#f2c96a"/>${scatter(r, [['dot', '#3f9a3c', 8], ['dot', '#fff6c8', 5]], 0, 0, 7, 8)}</g>`).join(''));
    case 'breadpizza': return V.plate(u, [[-8, 44, 72], [8, 76, 66]].map(([a, x, y]) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-22" y="-18" width="44" height="34" rx="9" fill="#a8642a"/><rect x="-18" y="-14" width="36" height="27" rx="6" fill="#f6d36a"/>${scatter(r, [['cap', '', 3], ['onion', '', 2], ['ball', '#d23a2a', 3]], 0, -1, 14, 9)}</g>`).join(''));
    case 'popcorn': return `<path d="M30 48 L90 48 L80 104 L40 104 Z" fill="#fff"/>${[0, 1, 2].map(i => `<path d="M${38 + i * 16} 48 L${40 + i * 14} 104 L${48 + i * 14} 104 L${46 + i * 16} 48Z" fill="#e0402c"/>`).join('')}<path d="M30 48 L90 48 L80 104 L40 104 Z" fill="url(#${u}g)" opacity=".25"/>${scatter(r, [['puff', '#fff6dc', 26], ['puff', '#f8e2a6', 8]], 60, 36, 30, 12)}`;
    case 'corn': return V.plate(u, `<g transform="rotate(-18 60 70)"><path d="M18 70 Q18 58 60 58 Q102 58 102 70 Q102 82 60 82 Q18 82 18 70Z" fill="#d9a21c"/>${Array.from({ length: 6 }, (_, j) => Array.from({ length: 13 }, (_, i) => `<ellipse cx="${24 + i * 6.2}" cy="${61 + j * 3.6}" rx="2.8" ry="1.7" fill="${j < 2 ? '#ffe27a' : '#f5c62a'}"/>`).join('')).join('')}<path d="M100 64 q14 -8 14 6 q-6 -2 -12 4" fill="#7fbf4a"/>${T.butter(52, 60)}</g>`);
    case 'kori': return V.plate(u, [0, 1, 2, 3].map(i => `<ellipse cx="${46 + i * 4}" cy="${78 - i * 5}" rx="30" ry="9" fill="#f2e6c8" stroke="#d9c79a" stroke-width="1"/>${scatter(r, [['dot', '#e2cf9e', 6]], 46 + i * 4, 78 - i * 5, 22, 5)}`).join(''));
    case 'pav': return V.plate(u, [[42, 72], [78, 72], [60, 62]].map(([x, y]) => `<ellipse cx="${x}" cy="${y + 4}" rx="17" ry="6" fill="#b56a2a"/><path d="M${x - 17} ${y + 3} Q${x - 15} ${y - 13} ${x} ${y - 13} Q${x + 15} ${y - 13} ${x + 17} ${y + 3} Z" fill="url(#${u}f)"/><ellipse cx="${x - 5}" cy="${y - 7}" rx="5" ry="2" fill="#fff" opacity=".55"/>`).join('') + T.butter(60, 82));
    case 'biryani': return V.handi(u, `<path d="M24 58 Q28 28 60 26 Q92 28 96 58 Z" fill="url(#${u}f)"/>${scatter(r, [['grain', '#fff8e6', 30], ['grain', '#f2a33a', 18]], 60, 44, 28, 13)}<g transform="translate(66 38) rotate(-20)"><path d="M-10 0 Q-10 -9 2 -9 Q12 -8 10 2 Q4 8 -4 6Z" fill="#a8521f"/><path d="M8 4 L18 12" stroke="#f3ead6" stroke-width="4" stroke-linecap="round"/><ellipse cx="-3" cy="-5" rx="4" ry="1.6" fill="#fff" opacity=".45"/></g>${scatter(r, [['mint', '', 3], ['onion', '#9a4a1a', 4], ['cashew', '', 3]], 52, 46, 22, 9)}`) + SIDE.cup(100, 98, '#f6f1e2');
  }
  return null;
}

const RULES = [
  [/burger/, { sp: 'burger' }], [/pizza sauce/, { v: 'katori', thin: 1, t: [['cori', '', 3]] }], [/bread pizza/, { sp: 'breadpizza' }], [/pizza/, { sp: 'pizza' }], [/garlic bread/, { sp: 'garlicbread' }],
  [/sandwich/, { sp: 'sandwich' }], [/french toast/, { sp: 'ftoast' }], [/bread butter|toast/, { sp: 'toast' }], [/bread pakoda|banana fry|pakoda|bajji|bonda/, { sp: 'fritters' }],
  [/neer dosa|neeru|^neer/, { sp: 'neer' }], [/uttappam/, { sp: 'uttappam' }], [/chila|cheela/, { sp: 'chila' }], [/omlette|omelette/, { sp: 'omelette' }], [/dosa/, { sp: 'dosa' }],
  [/vellyappam|aapam|appam/, { sp: 'appam' }], [/chili idli|chilli idli/, { v: 'kadai', t: [['cube', '#f6f1e6'], ['cap'], ['onion']], c: '#c42f1c', oil: 1 }], [/paniyaram/, { sp: 'paniyaram' }], [/idli|kadambu/, { sp: 'idli' }],
  [/puttu/, { sp: 'puttu' }], [/idiyappam/, { sp: 'idiyappam' }], [/poori|^puri$/, { sp: 'poori' }], [/parantha|paratha/, { sp: 'parantha' }], [/roll|wrap|frankie/, { sp: 'roll' }],
  [/^kori roti$/, { sp: 'kori' }], [/chappati|chapati|roti$|phulka|kayada/, { sp: 'chapati' }], [/^pav$/, { sp: 'pav' }], [/bhaji/, { sp: 'pavbhaji' }], [/paani puri|pani puri|golgappa/, { sp: 'panipuri' }],
  [/tikki|cutlet/, { sp: 'tikki' }], [/popcorn/, { sp: 'popcorn' }], [/^sweet corn$|corn on the cob|bhutta/, { sp: 'corn' }], [/biriyani|biryani/, { sp: 'biryani' }],
  [/butter chicken|dal makhani|makhani|handi/, { v: 'handi', swirl: 1, t: [['butter'], ['cori']] }], [/fish/, { v: 'handi', oil: 1, t: [['cleaf'], ['chilli']] }],
  [/kadai|bhindi|aloo fry|aloo capsicum|varavu|soya|egg roast|chicken masala|arbi|cajun/, { v: 'kadai', oil: 1 }],
  [/rasam|saar|parip|sambar|chutney|schezwan|pudina|pulinkari|^dal$/, { v: 'katori', thin: 1 }],
  [/thoran|beans|beetroot|chow chow|drumstick|moringa|koveka|^banana$|^jackfruit$|^papaya$|chicken fry|tandoori/, { v: 'plate', pile: 1 }],
  [/rice|pulao|pulav|puliyogare|khichdi/, { mound: 1 }], [/poha|avil|upma|semiya|daliya|tapioca|charmuri|mixture|makhana|sprout|sookh|chaat|corn fry|maggi|noodle|corn flakes|oats/, { v: 'bowl', pile: 1 }]];
const TYPEDEF = { l: { v: 'bowl' }, w: { v: 'handi' }, sd: { v: 'plate', pile: 1 }, r: { mound: 1 }, br: { sp: 'chapati' }, c: { v: 'katori', thin: 1 }, b: { v: 'bowl', pile: 1 }, s: { v: 'bowl', pile: 1 }, so: { v: 'bowl', thin: 1 }, sa: { v: 'katori', thin: 1 }, ds: { v: 'katori' } };
const EXTRA = [
  [/rajma|choley|chole|kadala|dal makhani|paneer|lababdar|butter/, { add: [['cori', '', 3]], swirl: 1 }], [/sambar|rasam|saar|parip|kootu|avial|raw mango|egg roast|varavu|aloo fry|lemon rice|puli|poha|upma|fish/, { add: [['cleaf', '', 3]] }],
  [/sprout|sookh|chaat|charmuri|chicken fry|tandoori|poha/, { side: 'lemon' }], [/tandoori|chicken fry|chicken masala/, { side2: 'onion' }], [/oats/, { add: [['bslice', '', 5]] }],
  [/jeera/, { add: [['dot', '#5a3a1a', 14], ['cori', '', 3]] }], [/ghee rice|pulao/, { add: [['cashew', '', 4], ['onion', '#9a4a1a', 3]] }], [/corn/, { add: [['kernel', '', 10]] }],
  [/fried rice/, { add: [['carrot', '', 5], ['pea', '', 5], ['bit', '#6fbf4a', 5]] }], [/egg-fried|egg fried/, { add: [['bit', '#f2c12a', 7]] }], [/methi/, { add: [['cori', '', 8]] }],
  [/lemon rice|puliyogare/, { add: [['peanut', '', 6]] }], [/schezwan/, { add: [['chilli', '', 2], ['dot', '#ffd0a0', 10]] }], [/pudina/, { add: [['mint', '', 2]] }], [/sweet chutney/, { add: [['dot', '#a85a2a', 6]] }],
  [/corn flakes/, { c: '#f7f3ea', add: [['bit', '#e8b34a', 16]] }], [/makhana/, { add: [['puff', '#fbf6ea', 12]] }], [/mixture/, { add: [['bit', '#e9b23a', 10], ['bit', '#c9302a', 6], ['peanut', '', 6]] }],
  [/maggi|noodle/, { add: [['noodle', '', 10], ['pea', '', 4]] }], [/charmuri/, { add: [['grain', '#fff8e8', 20], ['tomato', '', 3], ['onion', '', 2]] }], [/papdi|chaat/, { swirl: 1, add: [['bit', '#e9c46a', 8], ['dot', '#5aa83f', 6]] }],
  [/khichdi/, { add: [['dot', '#5a3a1a', 8], ['butter', '', 1]] }], [/kootu|avial/, { add: [['flake', '', 8]] }]];

function build(d, u, r) {
  const n = (d.name || '').toLowerCase().trim(); const seed = H(n || 'x');
  let c = foodColor(n + ' ' + (d.ing || []).map(i => i.n).slice(0, 2).join(' '), seed % 360);
  const rule = (RULES.find(([re]) => re.test(n)) || [null, TYPEDEF[d.type] || { v: 'bowl' }])[1];
  const ex = {}; for (const [re, o] of EXTRA) if (re.test(n)) { for (const k in o) ex[k] = k === 'add' ? [...(ex.add || []), ...o.add] : o[k] }
  if (ex.c) c = ex.c; if (rule.c) c = rule.c;
  const D = defs(u, c, GLAZE[seed % GLAZE.length]);
  const hot = ['l', 'w', 'sd'].includes(d.type) || /khichdi|upma|oats|sambar|rasam|biri|maggi/.test(n) || !!rule.mound;
  if (rule.sp) { const s = special(rule.sp, u, c, r); if (s) return { D, body: (rule.sp === 'burger' || rule.sp === 'popcorn' ? shadow(u, 60, 104, 40) : shadow(u, 60, 106, 52)) + `<g class="a-body">${hot && ['biryani', 'chapati', 'parantha', 'pavbhaji', 'idli', 'appam', 'puttu', 'idiyappam'].includes(rule.sp) ? steamP : ''}${s}</g>`, hot } }
  const pcs = [...(rule.t || []), ...piecesFrom(d.ing)].slice(0, 6).map(([k, col]) => [k, col, COUNTS[k] || 4]);
  const add = ex.add || [];
  let inner;
  if (rule.mound) inner = V.bowl(u, mound(u, c, r, [...pcs.filter(([k]) => !['flake', 'tomato', 'onion', 'grain'].includes(k)).slice(0, 3), ...add], n.includes('steamed') || n === 'rice' ? '#ffffff' : lt(c, .5)));
  else if (rule.pile && rule.v === 'plate') inner = V.plate(u, `<path d="M20 80 Q30 54 60 52 Q90 54 100 80 Q60 90 20 80Z" fill="url(#${u}f)"/>${scatter(r, [...pcs, ['flake', '', 14], ['dot', '#3a2420', 8], ...add], 60, 70, 32, 9)}`);
  else if (rule.pile) inner = V[rule.v || 'bowl'](u, pile(u, c, r, [...pcs, ...add]));
  else inner = V[rule.v || 'bowl'](u, surface(u, c, r, [...pcs, ...add], { thin: rule.thin, oil: rule.oil || /masala|curry|roast/.test(n), swirl: ex.swirl || rule.swirl, rx: rule.v === 'handi' ? 36 : rule.v === 'katori' ? 39 : rule.v === 'kadai' ? 44 : 40 }));
  const sides = (ex.side ? SIDE[ex.side](20, 100) : '') + (ex.side2 ? SIDE[ex.side2](100, 102) : '');
  return { D, body: shadow(u) + `<g class="a-body">${hot ? steamP : ''}${inner}${sides}</g>`, hot };
}
function svg(inner, cls, label) {
  return `<svg class="art ${cls || ''}" viewBox="0 0 120 120" role="img" aria-label="${String(label).replace(/[&<>"']/g, '')}" focusable="false">${inner}</svg>`;
}
export function dishArt(d, cls = '') {
  const u = 'a' + (++ART_N) + '_'; const r = rng(H((d.name || '') + (d.type || '')));
  const { D, body, hot } = build(d, u, r);
  return svg(D + body, cls + (hot ? ' hot' : ''), d.name || 'Dish');
}

function fruitBody(u, c, kind, r) {
  const leaf = `<g class="a-leaf"><path d="M60 30 q2-12 0-16" stroke="#6b4a1e" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M61 22 q14-14 28-6 q-12 14-28 6z" fill="#4f9a3a"/><path d="M63 21 q12-6 22-4" stroke="#8fd06b" stroke-width="1.4" fill="none"/></g>`;
  const ball = (x, y, s, col, lf) => `<g transform="translate(${x} ${y}) scale(${s}) translate(-60 -66)">${lf ? leaf : ''}<path d="M60 32 Q96 24 98 64 Q96 102 60 100 Q24 102 22 64 Q24 24 60 32 Z" fill="${col}"/>${gloss(u, 'M34 52 Q38 36 54 34 Q42 42 40 58 Z')}<ellipse class="a-spark" cx="80" cy="80" rx="5" ry="2.4" fill="#fff" opacity=".45" transform="rotate(-40 80 80)"/></g>`;
  switch (kind) {
    case 'banana': return `${shadow(u, 60, 104, 44)}<g class="a-body">${[0, 1].map(i => `<g transform="translate(${i * 6} ${i * -8})"><path d="M14 50 Q28 100 94 84 Q102 80 98 74 Q52 86 28 44 Q20 40 14 50 Z" fill="${i ? `url(#${u}f)` : dk(c, .12)}"/><path d="M14 50 l-4 -8 6 -2 4 6z" fill="#6b4a1e"/></g>`).join('')}${gloss(u, 'M32 58 Q48 80 82 78 Q50 72 36 54 Z')}</g>`;
    case 'melon': return `${shadow(u, 60, 104, 48)}<g class="a-body">${[[-14, 38, 60], [14, 82, 66]].map(([a, x, y]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-34 -6 Q0 44 34 -6 Z" fill="#2f8f3c"/><path d="M-30 -6 Q0 38 30 -6 Z" fill="#c9eeb0"/><path d="M-27 -6 Q0 32 27 -6 Z" fill="url(#${u}f)"/>${scatter(r, [['dot', '#2a1a10', 7]], 0, 4, 14, 6)}</g>`).join('')}</g>`;
    case 'half': return `${shadow(u, 60, 104, 46)}<g class="a-body"><path d="M14 64 Q16 30 60 28 Q104 30 106 64 Q104 98 60 100 Q16 98 14 64Z" fill="#7fbf4a"/><ellipse cx="60" cy="62" rx="40" ry="30" fill="url(#${u}f)"/><ellipse cx="60" cy="62" rx="16" ry="11" fill="${dk(c, .4)}"/>${scatter(r, [['ball', '#2a1a10', 14]], 60, 62, 12, 8)}${gloss(u, 'M30 52 Q36 38 52 36 Q40 44 36 58 Z')}</g>`;
    case 'pome': return `${shadow(u, 60, 104, 44)}<g class="a-body">${ball(48, 64, .8, `url(#${u}f)`, false)}<path d="M42 30 l4-8 4 6 4-6 4 8z" fill="${dk(c, .3)}"/><g transform="translate(84 80)"><ellipse rx="20" ry="16" fill="#f3d9c0"/><ellipse rx="17" ry="13" fill="#e8c2a2"/>${scatter(r, [['ball', '#c21d3f', 24]], 0, 0, 14, 10)}</g></g>`;
    case 'orange': return `${shadow(u, 60, 104, 44)}<g class="a-body">${ball(48, 62, .82, `url(#${u}f)`, true)}<g transform="translate(86 82)"><circle r="18" fill="#f39a1e"/><circle r="15.5" fill="#fbd27a"/>${Array.from({ length: 8 }, (_, i) => `<path d="M0 0 L${f1(Math.cos(i * .785) * 15)} ${f1(Math.sin(i * .785) * 15)}" stroke="#fff3d0" stroke-width="1.4"/>`).join('')}<circle r="2.5" fill="#fff3d0"/></g></g>`;
    case 'cut': return `${shadow(u, 60, 104, 44)}<g class="a-body">${ball(50, 62, .8, `url(#${u}f)`, true)}<g transform="translate(86 82)"><ellipse rx="18" ry="14" fill="${dk(c, .15)}"/><ellipse rx="15" ry="11.5" fill="${lt(c, .35)}"/>${scatter(r, [['bean', '#2a1a10', 3]], 0, 0, 6, 4)}</g></g>`;
    case 'guava': return `${shadow(u, 60, 104, 44)}<g class="a-body">${ball(48, 62, .8, `url(#${u}f)`, true)}<g transform="translate(86 82)"><ellipse rx="18" ry="14" fill="#8fc24a"/><ellipse rx="15.5" ry="11.5" fill="#f6a0a0"/>${scatter(r, [['dot', '#fbe3c0', 12]], 0, 0, 8, 6)}</g></g>`;
  }
  return `${shadow(u, 60, 104, 38)}<g class="a-body">${ball(60, 66, 1, `url(#${u}f)`, true)}</g>`;
}
export function fruitArt(f, cls = '') {
  const u = 'a' + (++ART_N) + '_'; const n = f.name.toLowerCase(); const r = rng(H(n));
  const map = [[/banana/, '#f2cf3c', 'banana'], [/apple/, '#d93a34', 'round'], [/papaya/, '#f08a3c', 'half'], [/guava/, '#9cc94a', 'guava'], [/pomegranate/, '#b5203a', 'pome'], [/orange|mosambi|kinnow/, '#f39a1e', 'orange'],
    [/sapota|chikoo/, '#9a6a3e', 'cut'], [/watermelon/, '#ef4b5a', 'melon'], [/mango/, '#f3b52a', 'round'], [/grape/, '#6c3c8c', 'round'], [/pear/, '#c9d95a', 'round']];
  const m = map.find(([re]) => re.test(n)) || [null, hsl(H(n) % 360, 65, 55), 'round'];
  return svg(defs(u, m[1], '#ffffff') + fruitBody(u, m[1], m[2], r), cls, f.name);
}
export function drinkArt(dr, cls = '') {
  const u = 'a' + (++ART_N) + '_'; const n = dr.name.toLowerCase(); const r = rng(H(n));
  if (/coconut/.test(n)) return svg(defs(u, '#5f9e3a', '#fff') + `${shadow(u, 60, 106, 38)}<g class="a-body"><path d="M24 60 Q22 98 60 102 Q98 98 96 60 Q94 34 60 22 Q26 34 24 60 Z" fill="url(#${u}f)"/><path d="M30 46 Q60 54 90 46" stroke="#8fca5a" stroke-width="2" fill="none" opacity=".7"/><ellipse cx="60" cy="30" rx="14" ry="6" fill="#f4f1dc"/><ellipse cx="60" cy="30" rx="9" ry="3.6" fill="#e9f2d2"/><path d="M64 4 L60 30" stroke="#e94e6b" stroke-width="4.5" stroke-linecap="round"/><path d="M64 4 L60 30" stroke="#fff" stroke-width="1.2" stroke-dasharray="3 4" opacity=".7"/>${gloss(u, 'M34 56 Q38 36 56 30 Q42 42 40 60 Z')}</g>`, cls, dr.name);
  if (/tea|coffee|chai/.test(n)) {
    const c = /green/.test(n) ? '#b7a94a' : '#a8642a';
    return svg(defs(u, c, '#ffffff') + `${shadow(u, 60, 106, 46)}<g class="a-body">${steamP}<ellipse cx="60" cy="94" rx="46" ry="11" fill="#e3e8ec"/><ellipse cx="60" cy="92" rx="40" ry="8" fill="#fbfcfd"/><path d="M92 58 q16 0 14 14 q-2 10 -16 10" fill="none" stroke="#dfe5ea" stroke-width="6"/><path d="M28 50 Q30 90 60 92 Q90 90 92 50 Z" fill="#fbfcfd"/><ellipse cx="60" cy="50" rx="32" ry="8" fill="#e3e8ec"/><ellipse cx="60" cy="51" rx="28" ry="6" fill="url(#${u}f)"/><path d="M70 50 L80 24" stroke="#d9cfb0" stroke-width="1.2"/><rect x="76" y="14" width="12" height="12" rx="2" fill="#5f9e3a"/><path d="M34 58 Q36 80 48 88" stroke="#dfe5ea" stroke-width="3" fill="none" stroke-linecap="round"/></g>`, cls, dr.name);
  }
  const c = /chia/.test(n) ? '#e9f0dc' : /jeera|cumin/.test(n) ? '#d9bf74' : /lemon|nimbu/.test(n) ? '#f4e46a' : /butter|lassi|milk|chaas/.test(n) ? '#f5f2e6' : hsl(H(n) % 360, 62, 62);
  if (/jeera|cumin/.test(n)) return svg(defs(u, c, '#fff') + `${shadow(u, 60, 106, 32)}<g class="a-body"><path d="M32 18 L88 18 L82 100 Q60 106 38 100 Z" fill="url(#${u}st)"/><ellipse cx="60" cy="18" rx="28" ry="5" fill="#eef1f3" stroke="#a9b2b9"/><ellipse cx="60" cy="21" rx="25" ry="4" fill="url(#${u}f)"/>${scatter(r, [['dot', '#6b4a2a', 12]], 60, 21, 18, 2.5)}<path d="M40 26 L44 94" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/></g>`, cls, dr.name);
  const short = /butter|lassi/.test(n);
  const g = short ? ['M34 30 L86 30 L82 100 Q60 106 38 100 Z', 'M36 46 L84 46 L80.5 98 Q60 103 39.5 98 Z', 46] : ['M30 16 L90 16 L82 100 Q60 106 38 100 Z', 'M33 40 L87 40 L80.8 98 Q60 103 39.2 98 Z', 40];
  return svg(defs(u, c, '#fff') + `${shadow(u, 60, 106, 32)}<g class="a-body"><path d="${g[0]}" fill="#fff" opacity=".35" stroke="#ffffff" stroke-opacity=".95" stroke-width="2"/><path d="${g[1]}" fill="url(#${u}f)" opacity=".94"/><ellipse cx="60" cy="${g[2]}" rx="26" ry="4" fill="${lt(c, .45)}"/>
<g class="a-bub">${/chia/.test(n) ? scatter(r, [['dot', '#2f2a24', 26]], 60, 72, 18, 24) : ''}<circle cx="52" cy="84" r="2.4" fill="#fff" opacity=".75"/><circle cx="66" cy="74" r="1.8" fill="#fff" opacity=".75"/><circle cx="58" cy="64" r="1.4" fill="#fff" opacity=".75"/></g>
${/lemon|chia/.test(n) ? `<g transform="translate(86 22)"><circle r="12" fill="#f5e04a" stroke="#e5c51f" stroke-width="3"/>${Array.from({ length: 8 }, (_, i) => `<path d="M0 0 L${f1(Math.cos(i * .785) * 9)} ${f1(Math.sin(i * .785) * 9)}" stroke="#fff6a8" stroke-width="1.4"/>`).join('')}</g>` : ''}
${short ? `<g transform="translate(70 34)">${T.mint(0, 0, '', () => .1)}${T.mint(6, -2, '', () => .6)}</g>${scatter(r, [['cori', '', 3]], 56, 46, 16, 2)}` : `<path d="M72 0 L62 58" stroke="#e94e6b" stroke-width="5" stroke-linecap="round"/><path d="M72 0 L62 58" stroke="#fff" stroke-width="1.4" stroke-dasharray="3 4" opacity=".75"/>`}<path d="M38 ${short ? 40 : 28} L44 94" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/></g>`, cls, dr.name);
}

function jar(u, c, r) { return `${shadow(u, 60, 106, 30)}<g class="a-body"><rect x="34" y="12" width="52" height="16" rx="5" fill="#c9633b"/><rect x="34" y="12" width="52" height="6" rx="3" fill="#e4855c"/><path d="M30 34 Q30 26 40 26 L80 26 Q90 26 90 34 L90 92 Q90 102 80 102 L40 102 Q30 102 30 92 Z" fill="#fff" opacity=".35" stroke="#fff" stroke-opacity=".9" stroke-width="2"/><path d="M33 52 L87 52 L87 92 Q87 99 80 99 L40 99 Q33 99 33 92 Z" fill="url(#${u}f)"/>${scatter(r, [['dot', dk(c, .3), 16]], 60, 76, 22, 18)}<path d="M38 34 L38 94" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/></g>` }
function sack(u, c, r) { return `${shadow(u, 60, 106, 38)}<g class="a-body"><path d="M26 100 Q18 60 34 34 L86 34 Q102 60 94 100 Q60 108 26 100 Z" fill="url(#${u}b)"/><path d="M34 34 Q60 26 86 34 Q76 22 60 20 Q44 22 34 34 Z" fill="#e2c894"/><ellipse cx="60" cy="32" rx="24" ry="6" fill="url(#${u}f)"/>${scatter(r, [['grain', dk(c, .15), 14]], 60, 31, 20, 4)}<path d="M40 34 Q60 42 80 34" stroke="#8a6a3a" stroke-width="3" fill="none"/>${gloss(u, 'M30 90 Q26 64 38 42 Q34 66 36 90 Z')}</g>` }
function leafy(u) { return `${shadow(u, 60, 104, 36)}<g class="a-body a-leaf">${[[-24], [0], [24]].map(([a]) => `<g transform="rotate(${a} 60 100)"><path d="M60 100 Q30 76 36 40 Q46 18 60 14 Q74 18 84 40 Q90 76 60 100 Z" fill="url(#${u}f)"/><path d="M60 96 V22" stroke="#bfe39a" stroke-width="2"/></g>`).join('')}</g>` }
function veg(u, c, kind) {
  if (kind === 'long') return `${shadow(u, 60, 104, 44)}<g class="a-body"><path d="M18 72 Q20 46 60 44 Q100 46 102 72 Q100 96 60 96 Q20 96 18 72 Z" fill="url(#${u}f)"/><ellipse cx="44" cy="62" rx="3" ry="1.6" fill="${dk(c, .3)}"/><ellipse cx="72" cy="78" rx="3" ry="1.6" fill="${dk(c, .3)}"/>${gloss(u, 'M28 64 Q40 50 62 50 Q42 56 34 70 Z')}</g>`;
  if (kind === 'pod') return `${shadow(u, 60, 104, 44)}<g class="a-body"><path d="M14 80 Q40 36 104 34 Q96 50 70 70 Q40 92 14 80 Z" fill="url(#${u}f)"/><path d="M20 78 Q52 60 98 38" stroke="${lt(c, .45)}" stroke-width="2.5" fill="none"/><path d="M104 34 l8 -6" stroke="#3f8f2f" stroke-width="4" stroke-linecap="round"/></g>`;
  return `${shadow(u, 60, 104, 38)}<g class="a-body"><g class="a-leaf"><path d="M50 30 q10 -6 20 0 q-6 6 -10 4 q-4 2 -10 -4z" fill="#4f9a3a"/></g><path d="M60 32 Q98 30 98 68 Q96 102 60 102 Q24 102 22 68 Q22 30 60 32 Z" fill="url(#${u}f)"/>${gloss(u, 'M34 56 Q38 40 54 36 Q42 44 40 60 Z')}<ellipse class="a-spark" cx="80" cy="82" rx="5" ry="2.4" fill="#fff" opacity=".45" transform="rotate(-40 80 82)"/></g>`;
}
const VEG_RE = /gourd|eggplant|brinjal|baingan|okra|bhindi|radish|mooli|turnip|pumpkin|squash|zucchini|cabbage|broccoli|mushroom|spinach|palak|amaranth|greens|leeks?|celery|lettuce|kale|bok choy|bamboo|yam|plantain|sweet potato|beans?|cluster|tindora|parwal|lotus stem|jackfruit|avocado|cucumber|bell pepper|jalape|olive|shallot|spring onion|scallion|corn|peas|vegetable/;
const FRUIT_RE = /^(ripe )?(banana|apple|guava|pomegranate|orange|mosambi|sweet lime|kinnow|sapota|chikoo|watermelon|muskmelon|grapes?|pears?|papaya|mango|pineapple|strawberr(y|ies)|kiwi|avocado|plums?|peach(es)?|figs?|lychee|custard apple|jamun|berries)s?$/;
const ING_ART = [
  [/masala|powder|seasoning/, 'jar'], [/ripe banana/, 'fruit:banana', '#f2cf3c'], [/raw papaya/, 'veg:long', '#8cc152'], [/papaya/, 'fruit:half', '#f08a3c'], [/seeds|ajwain|oregano/, 'jar'], [/red chill/, 'veg:pod', '#d23a22'],
  [/chicken|mutton/, 'drum', '#d07a3c'], [/fish|prawn/, 'fishi'], [/^eggs?$/, 'egg', '#f6ecd8'], [/paneer|cheese|butter/, 'cube'], [/milk|cream|mayonnaise/, 'bottle', '#f7f4ea'], [/curd/, 'dish', '#f5f1e4'], [/ghee/, 'jar', '#f2cf5a'],
  [/leaves|coriander|mint|methi|moringa|spinach|lettuce|spring onion/, 'leaf', '#4f9a3a'], [/okra|beans|drumstick|green chilli|chilli|peas/, 'veg:pod', '#5ea33d'],
  [/potato|tapioca|colocasia|arbi|ginger/, 'veg:long', '#c9965a'], [/carrot/, 'veg:pod', '#f08a2a'], [/onion/, 'veg', '#b4486a'], [/garlic/, 'veg', '#f1e9dc'], [/tomato/, 'veg', '#e0402c'], [/capsicum/, 'veg', '#3f9a3c'],
  [/beetroot/, 'veg', '#9c1e48'], [/cauliflower/, 'veg', '#f4ecd6'], [/bottle gourd|chow chow|ivy gourd|cucumber/, 'veg:long', '#8cbf5a'], [/raw mango|mango/, 'veg', '#9cc94a'], [/raw banana/, 'fruit:banana', '#8cb84a'], [/jackfruit/, 'veg', '#b7b03a'],
  [/lemon/, 'fruit:round', '#f3df3a'], [/tender coconut/, 'coco'], [/coconut/, 'fruit:half', '#f6f1e4'], [/sweet corn|corn$/, 'cob'], [/mixed vegetables/, 'dish', '#7fb24a'],
  [/dal|chana|rajma|gram|besan|soya/, 'dish'], [/rice|flour|rava|poha|vermicelli|wheat|oats|maida|noodles|corn flakes|puffed|papdi|shells|wafers|kernels/, 'sack'],
  [/bread|pav|buns|base|crumbs/, 'bread', '#d8a45c'], [/peanuts|cashews|makhana|chia/, 'jar'], [/sauce|oil|honey|vinegar/, 'bottle'], [/sugar|jaggery|salt|dates|tamarind|yeast|tea/, 'jar']];
export function ingArt(name, cls = '') {
  const u = 'a' + (++ART_N) + '_'; const n = name.toLowerCase(); const seed = H(n); const r = rng(seed);
  // whole fruits get the fruit drawing, never a jar or cup
  if (FRUIT_RE.test(n) && !/raw|powder|juice|pulp|dried|essence/.test(n)) return fruitArt({ name }, cls);
  const m = ING_ART.find(([re]) => re.test(n)) || (VEG_RE.test(n) ? [null, /gourd|cucumber|eggplant|brinjal|radish|drumstick|plantain|yam|zucchini/.test(n) ? 'veg:long' : /leaf|leaves|greens|spinach|palak|amaranth|cabbage|lettuce|kale|bok choy/.test(n) ? 'leaf' : 'veg', null]
    : /chicken|mutton|lamb|beef|pork|keema|duck|bacon|ham\b/.test(n) ? [null, 'drum', '#d07a3c'] : /crab|squid|mussel|clam|fish|salmon|tuna|anchov/.test(n) ? [null, 'fishi', null]
    : /noodle|pasta|spaghetti|penne|lasagna|macaroni|tortilla|wrap/.test(n) ? [null, 'sack', null] : [null, 'jar', null]);
  const SP = [[/sugar|makhana|salt/, '#f6f2e8'], [/jaggery|tamarind|dates/, '#8a4a22'], [/cumin|ajwain|fenugreek|coriander seeds/, '#a8864a'], [/mustard/, '#4a3426'], [/chia/, '#5a5a52'], [/oregano|kasuri|tea/, '#6f8a3a'],
    [/yeast|cashew/, '#ecd9ae'], [/peanut/, '#c9965a'], [/amchur/, '#d8b46a'], [/turmeric/, '#e8b420'], [/soy|vinegar/, '#3a2414'], [/honey|oil/, '#e0a72a']];
  const sp = SP.find(([re]) => re.test(n)); const earthy = ['#c9592b', '#b8742d', '#a8432a', '#d39a3a', '#8f5a2a'];
  const c = m[2] || (sp && sp[1]) || (m[1] === 'jar' || m[1] === 'bottle' ? earthy[seed % earthy.length] : foodColor(n, seed % 360));
  const D = defs(u, c, m[1] === 'sack' ? '#cfae7a' : GLAZE[seed % GLAZE.length]);
  const [k, sub] = m[1].split(':');
  let body;
  if (k === 'drum') body = `${shadow(u, 60, 104, 40)}<g class="a-body"><path d="M74 66 L96 92" stroke="#f3ead6" stroke-width="9" stroke-linecap="round"/><circle cx="98" cy="88" r="7" fill="#f3ead6"/><circle cx="92" cy="96" r="7" fill="#f3ead6"/><path d="M30 24 Q64 14 82 48 Q90 70 72 76 Q50 82 32 62 Q14 40 30 24 Z" fill="url(#${u}f)"/>${gloss(u, 'M34 30 Q52 22 66 32 Q50 30 38 40 Z')}</g>`;
  else if (k === 'fishi') body = `${shadow(u, 60, 104, 46)}<g class="a-body"><path d="M14 62 Q50 30 90 58 L108 42 L104 62 L108 82 L90 66 Q50 94 14 62Z" fill="#7fa7c4"/><path d="M14 62 Q50 40 90 58" fill="#a9c8de"/><circle cx="28" cy="58" r="3" fill="#1a2a3a"/>${gloss(u, 'M30 52 Q52 40 74 48 Q52 46 36 56 Z')}</g>`;
  else if (k === 'egg') body = `${shadow(u, 60, 104, 40)}<g class="a-body"><path d="M80 40 Q102 44 102 74 Q100 98 80 98 Q60 98 58 74 Q60 44 80 40 Z" fill="${dk(c, .06)}"/><path d="M46 20 Q72 24 74 64 Q72 96 46 96 Q20 96 18 64 Q20 24 46 20 Z" fill="url(#${u}f)"/>${gloss(u, 'M28 52 Q30 32 44 26 Q34 36 32 56 Z')}</g>`;
  else if (k === 'cube') { const cc = /butter/.test(n) ? '#f4dc7a' : /cheese/.test(n) ? '#f2c84b' : '#f6efdc'; body = `${shadow(u, 60, 104, 40)}<g class="a-body"><path d="M60 30 L96 46 L60 62 L24 46 Z" fill="${lt(cc, .35)}"/><path d="M24 46 L60 62 L60 100 L24 84 Z" fill="${dk(cc, .06)}"/><path d="M96 46 L60 62 L60 100 L96 84 Z" fill="${dk(cc, .2)}"/>${/cheese/.test(n) ? '<circle cx="40" cy="72" r="4" fill="#d9a82a"/><circle cx="78" cy="80" r="5" fill="#c99a22"/>' : ''}<path d="M36 46 L60 36 L70 40 L46 50 Z" fill="#fff" opacity=".55"/></g>` }
  else if (k === 'bottle') body = `${shadow(u, 60, 106, 28)}<g class="a-body"><rect x="50" y="8" width="20" height="12" rx="3" fill="#3b6fb0"/><path d="M52 20 L68 20 L70 34 Q86 40 86 56 L86 96 Q86 104 78 104 L42 104 Q34 104 34 96 L34 56 Q34 40 50 34 Z" fill="url(#${u}f)"/><rect x="38" y="60" width="44" height="22" rx="4" fill="#fff" opacity=".85"/><path d="M40 46 L40 98" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/></g>`;
  else if (k === 'leaf') body = leafy(u);
  else if (k === 'veg') body = veg(u, c, sub);
  else if (k === 'fruit') body = fruitBody(u, c, sub, r);
  else if (k === 'dish') body = shadow(u) + `<g class="a-body">${V.bowl(u, pile(u, c, r, piecesFrom([{ n }]).map(([kk, cc]) => [kk, cc, 10])))}</g>`;
  else if (k === 'sack') body = sack(u, /wheat|atta|maida|flour/.test(n) ? '#efe2c2' : foodColor(n, 42), r);
  else if (k === 'bread') body = shadow(u) + `<g class="a-body">${special('toast', u, c, r)}</g>`;
  else if (k === 'cob') body = shadow(u) + `<g class="a-body">${special('corn', u, c, r)}</g>`;
  else if (k === 'coco') return drinkArt({ name: 'tender coconut' }, cls);
  else body = jar(u, c, r);
  return svg(D + body, cls, name);
}
export function artFor(id, L, produce, cls = '') {
  if (id?.startsWith('fr_')) { const f = produce.fruits.find(o => o.id === id); return f ? fruitArt(f, cls) : '' }
  if (id?.startsWith('dr_')) { const d = produce.drinks.find(o => o.id === id); return d ? drinkArt(d, cls) : '' }
  const d = L[id]; return d ? dishArt(d, cls) : '';
}

export const ART_CSS = `
.art{display:block;overflow:visible;color:var(--ink,#333)}
.art .a-body,.art .a-sh{transform-box:fill-box;transform-origin:50% 100%;transition:transform .45s cubic-bezier(.34,1.56,.64,1)}
.art .a-steam path{stroke-dasharray:6 30;animation:a-steam 2.4s linear infinite}
.art .a-steam path:nth-child(2){animation-delay:-.8s}.art .a-steam path:nth-child(3){animation-delay:-1.6s}
.art .a-bub circle{animation:a-bub 2.6s ease-in infinite;transform-box:fill-box}
.art .a-bub circle:nth-child(2n){animation-delay:-1.1s}
.art .a-leaf{transform-box:fill-box;transform-origin:50% 100%;animation:a-sway 3.2s ease-in-out infinite}
.art .a-gl{transition:opacity .4s}
.art.float .a-body{animation:a-float 3.6s ease-in-out infinite}
.art.float .a-sh{animation:a-shad 3.6s ease-in-out infinite}
:hover>.art .a-body,.art:hover .a-body{transform:translateY(-5px) rotate(-3deg) scale(1.04)}
:hover>.art .a-sh,.art:hover .a-sh{transform:scale(.86)}
:hover>.art .a-gl,.art:hover .a-gl{opacity:1}
:active>.art .a-body{transform:scale(.94,.88);transition-duration:.12s}
.art.pop .a-body{animation:a-pop .6s cubic-bezier(.34,1.56,.64,1)}
@keyframes a-steam{0%{stroke-dashoffset:36;opacity:0}30%{opacity:.9}100%{stroke-dashoffset:0;opacity:0}}
@keyframes a-bub{0%{transform:translateY(8px);opacity:0}30%{opacity:.9}100%{transform:translateY(-26px);opacity:0}}
@keyframes a-sway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(5deg)}}
@keyframes a-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px) rotate(-1.5deg)}}
@keyframes a-shad{0%,100%{transform:scale(1)}50%{transform:scale(.88)}}
@keyframes a-pop{0%{transform:scale(.4) rotate(-12deg);opacity:0}70%{transform:scale(1.08) rotate(3deg);opacity:1}100%{transform:none}}
@media (prefers-reduced-motion:reduce){.art *{animation:none!important;transition:none!important}}
`;
export { LOADER_SVG, LOADER_CSS, LOADER_HTML } from './loader';
