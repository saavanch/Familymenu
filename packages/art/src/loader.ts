/* Loading screen: ingredients drop into a clay pot one by one, each lands with a ripple,
   the curry warms from cream to orange, a warm light swells, then steam and a sparkle. 3.2 s loop. */
const ING = [
  // tomato
  `<circle r="8.5" fill="#e0402c"/><circle cx="-2.6" cy="-2.6" r="2.6" fill="#ff9a86" opacity=".8"/><path d="M-3 -8 q3 -3 6 0 q-3 1.5 -6 0z" fill="#3f9a3c"/>`,
  // onion
  `<ellipse rx="8" ry="7.5" fill="#b4486a"/><path d="M-5 -1 q5 -6 10 0" stroke="#e7a6bd" stroke-width="1.4" fill="none"/><path d="M0 -7.5 v-3" stroke="#8a3a52" stroke-width="2" stroke-linecap="round"/><ellipse cx="-3" cy="-3" rx="2" ry="1.3" fill="#fff" opacity=".45"/>`,
  // green chilli
  `<path d="M-11 2 Q0 -6 11 -2 Q2 5 -11 2Z" fill="#4e9a32"/><path d="M-11 2 l-3 -3" stroke="#2f6a20" stroke-width="2" stroke-linecap="round"/><path d="M-6 0 Q0 -3 6 -2" stroke="#9ad86e" stroke-width="1.2" fill="none"/>`,
  // paneer cube
  `<path d="M0 -7 L8 -3 L0 1 L-8 -3Z" fill="#fffaf0"/><path d="M-8 -3 L0 1 L0 9 L-8 5Z" fill="#f1e6cc"/><path d="M8 -3 L0 1 L0 9 L8 5Z" fill="#ddd0b0"/>`,
  // carrot coin
  `<ellipse rx="7.5" ry="7" fill="#f07b1f"/><ellipse rx="4.5" ry="4" fill="#f9a64a"/><ellipse cx="-2" cy="-2.4" rx="2" ry="1.2" fill="#fff" opacity=".5"/>`,
  // coriander
  `<g fill="#3e9a35"><circle cx="0" cy="-3" r="3.4"/><circle cx="-3.4" cy="1.6" r="3.4"/><circle cx="3.4" cy="1.6" r="3.4"/></g><circle r="1.4" fill="#8fd06b"/>`
];
const XS = [78, 116, 96, 124, 86, 106];

export const LOADER_SVG = `<svg class="ld-svg" viewBox="0 0 200 200" role="img" aria-label="Cooking up your week">
<defs>
<radialGradient id="ldGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".95"/><stop offset=".45" stop-color="#ffb347" stop-opacity=".35"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<linearGradient id="ldBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf" stop-opacity="0"/><stop offset="1" stop-color="#fff3cf" stop-opacity=".55"/></linearGradient>
<linearGradient id="ldClay" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ec9a68"/><stop offset=".5" stop-color="#c25a30"/><stop offset="1" stop-color="#7a2f17"/></linearGradient>
<linearGradient id="ldGloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="ldShadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#2a1a08" stop-opacity=".28"/><stop offset="1" stop-color="#2a1a08" stop-opacity="0"/></radialGradient>
<clipPath id="ldMouth"><rect x="40" y="0" width="120" height="121"/></clipPath>
</defs>
<circle class="ld-glow" cx="100" cy="118" r="92" fill="url(#ldGlow)"/>
<path class="ld-beam" d="M86 0 L114 0 L150 118 L50 118 Z" fill="url(#ldBeam)"/>
<ellipse cx="100" cy="182" rx="56" ry="8" fill="url(#ldShadow)"/>
<g class="ld-pot">
  <path d="M50 118 Q30 140 42 162 Q60 182 100 182 Q140 182 158 162 Q170 140 150 118 Z" fill="url(#ldClay)"/>
  <path d="M38 150 Q100 170 162 150" stroke="#f3d6a8" stroke-width="3" fill="none" opacity=".7"/>
  <path d="M40 157 Q100 177 160 157" stroke="#7a2f17" stroke-width="1.6" fill="none" opacity=".5"/>
  <path d="M52 128 Q46 150 62 168 Q54 150 58 128 Z" fill="url(#ldGloss)" opacity=".7"/>
  <ellipse cx="100" cy="118" rx="54" ry="13" fill="#d06d40"/>
  <ellipse cx="100" cy="119" rx="47" ry="10" fill="#5a2310"/>
  <ellipse class="ld-curry" cx="100" cy="121" rx="44" ry="8.4" fill="#f6e7b8"/>
  <ellipse class="ld-shine" cx="86" cy="119" rx="14" ry="2.4" fill="#fff" opacity=".55"/>
  <g class="ld-bubbles" fill="#fff4d6">${[[84, 121, 2.2], [104, 123, 1.6], [116, 120, 2], [94, 124, 1.4]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" style="animation-delay:${i * .17}s"/>`).join('')}</g>
  <g class="ld-ripples" fill="none" stroke="#fff7e0" stroke-width="1.6">${XS.map((x, i) => `<ellipse cx="${x}" cy="121" rx="9" ry="2.6" style="animation-delay:${(i * .28).toFixed(2)}s"/>`).join('')}</g>
</g>
<g clip-path="url(#ldMouth)">${ING.map((g, i) => `<g transform="translate(${XS[i]} 119)"><g class="ld-ing" style="animation-delay:${(i * .28).toFixed(2)}s"><g transform="scale(1.45)">${g}</g></g></g>`).join('')}</g>
<path d="M46 118 A54 13 0 0 0 154 118" fill="none" stroke="#e8a27a" stroke-width="3.2"/>
<g class="ld-steam" fill="none" stroke="#b59d86" stroke-width="3.8" stroke-linecap="round"><path d="M84 104c-7-8 7-13 0-22"/><path d="M100 100c-7-8 7-13 0-22"/><path d="M116 104c-7-8 7-13 0-22"/></g>
<g class="ld-spark" fill="#f6b93b"><path d="M150 88 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z"/><path d="M52 94 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/></g>
</svg>`;

export const LOADER_CSS = `
.ld{position:fixed;inset:0;z-index:100;display:grid;place-items:center;background:var(--bg,#f7f7f4);transition:opacity .5s ease,visibility .5s}
.ld.done{opacity:0;visibility:hidden}
.ld-box{display:grid;justify-items:center;gap:6px;transform:translateY(-4%)}
.ld-svg{width:min(240px,58vw);height:auto;overflow:visible}
.ld-t{font:800 24px/1.1 "Plus Jakarta Sans",system-ui,sans-serif;letter-spacing:-.02em;color:var(--ink,#1b1d19)}
.ld-s{font:600 14px/1.4 "Plus Jakarta Sans",system-ui,sans-serif;color:var(--mute,#6a6f66)}
.ld-s i{display:inline-block;animation:ld-dot 1.2s infinite;font-style:normal}.ld-s i:nth-child(2){animation-delay:.2s}.ld-s i:nth-child(3){animation-delay:.4s}
.ld-ing{animation:ld-drop 3.2s cubic-bezier(.5,0,.75,.6) infinite both;transform-box:fill-box;transform-origin:center}
.ld-ripples ellipse{animation:ld-ripple 3.2s ease-out infinite both;transform-box:fill-box;transform-origin:center}
.ld-curry{animation:ld-cook 3.2s ease-in-out infinite}
.ld-glow{animation:ld-glow 3.2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.ld-beam{animation:ld-beam 3.2s ease-in-out infinite}
.ld-pot{animation:ld-bob 3.2s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.ld-steam path{stroke-dasharray:8 40;animation:ld-steam 3.2s linear infinite}
.ld-steam path:nth-child(2){animation-delay:.15s}.ld-steam path:nth-child(3){animation-delay:.3s}
.ld-bubbles circle{animation:ld-bub 3.2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.ld-spark path{animation:ld-spark 3.2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}.ld-spark path:nth-child(2){animation-delay:.18s}
@keyframes ld-drop{0%{transform:translateY(-130px) rotate(-50deg);opacity:0}6%{opacity:1}26%{transform:translateY(0) rotate(20deg);opacity:1}32%{transform:translateY(6px) rotate(26deg) scale(.5);opacity:0}100%{transform:translateY(6px) scale(.5);opacity:0}}
@keyframes ld-ripple{0%,25%{opacity:0;transform:scale(.2)}27%{opacity:.9}44%{opacity:0;transform:scale(1.8)}100%{opacity:0}}
@keyframes ld-cook{0%,18%{fill:#f6e7b8}62%,88%{fill:#e3672c}100%{fill:#f6e7b8}}
@keyframes ld-glow{0%,15%{opacity:.25;transform:scale(.82)}70%,86%{opacity:1;transform:scale(1.06)}100%{opacity:.25;transform:scale(.82)}}
@keyframes ld-beam{0%,20%{opacity:0}70%,86%{opacity:.9}100%{opacity:0}}
@keyframes ld-bob{0%,24%,100%{transform:none}27%{transform:scaleY(.985)}30%{transform:none}36%{transform:scaleY(.985)}39%{transform:none}45%{transform:scaleY(.985)}48%{transform:none}54%{transform:scaleY(.985)}57%{transform:none}}
@keyframes ld-steam{0%,62%{stroke-dashoffset:48;opacity:0}70%{opacity:.85}96%{stroke-dashoffset:0;opacity:0}100%{opacity:0}}
@keyframes ld-bub{0%,58%{transform:scale(0);opacity:0}66%{transform:scale(1);opacity:.9}74%{transform:scale(.2);opacity:0}80%{transform:scale(1);opacity:.9}88%,100%{transform:scale(0);opacity:0}}
@keyframes ld-spark{0%,74%{transform:scale(0) rotate(0);opacity:0}82%{transform:scale(1.2) rotate(45deg);opacity:1}92%,100%{transform:scale(0) rotate(90deg);opacity:0}}
@keyframes ld-dot{0%,60%,100%{opacity:.25}30%{opacity:1}}
@media (prefers-reduced-motion:reduce){.ld *{animation:none!important}.ld-ing,.ld-ripples,.ld-bubbles,.ld-spark{display:none}.ld-curry{fill:#e3672c}.ld-glow{opacity:.8}.ld-steam path{stroke-dasharray:none;opacity:.6}}
`;

export const LOADER_HTML = `<div class="ld-box">${LOADER_SVG}<div class="ld-t">Family Menu</div><div class="ld-s">Cooking up your week<i>.</i><i>.</i><i>.</i></div></div>`;
