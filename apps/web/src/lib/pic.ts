// Food pictures: the AI photo (a transparent cutout) when there is one, otherwise the drawn art.
import { dishArt, fruitArt, drinkArt, ingArt } from '@family-menu/art';
import type { Dish, Fruit, Drink } from '@family-menu/planner';

const esc = (s: string) => s.replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]!));
/** Lists use the 384px copy the generator saves next to the full photo. */
export const small = (url: string) => url.replace(/\.png$/, '-384.png');

function img(url: string, cls: string, size: 'sm' | 'lg') {
  const src = size === 'sm' ? small(url) : url;
  return `<img class="art photo ${esc(cls)}" src="${esc(src)}" alt="" loading="lazy" decoding="async" draggable="false" onerror="this.onerror=null;this.src='${esc(url)}'">`;
}
export const dishPic = (d: Dish, cls = '', size: 'sm' | 'lg' = 'sm') => (d.photo ? img(d.photo, cls, size) : dishArt(d as any, cls));
export const fruitPic = (f: Fruit, cls = '', size: 'sm' | 'lg' = 'sm') => (f.photo ? img(f.photo, cls, size) : fruitArt(f as any, cls));
export const drinkPic = (d: Drink, cls = '', size: 'sm' | 'lg' = 'sm') => (d.photo ? img(d.photo, cls, size) : drinkArt(d as any, cls));

/** Ingredient icon: the fruit's photo when the library has one, else the drawn icon. */
export function ingPic(name: string, fd: { lib: { fruits: Fruit[] } }, cls = 'ia') {
  const f = fd.lib.fruits.find(x => x.name.toLowerCase() === name.toLowerCase() || x.name.toLowerCase().replace(/s$/, '') === name.toLowerCase().replace(/s$/, ''));
  return f?.photo ? img(f.photo, cls, 'sm') : ingArt(name, cls);
}
