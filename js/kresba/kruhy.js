// Dva plné kruhy: výška (obzor vodorovně, zenit nahoře) a azimut (jih nahoře, východ vlevo).
// Vstupem jsou hotové polohy, výstupem text SVG v bodech obrazovky.

import { symbol, BARVY } from './symboly.js';

const RAD = Math.PI / 180;
const VEN = 19;        // vzdálenost symbolu od kruhu
const VYBER = 13;      // poloměr kroužku kolem vybraného tělesa
const ROZESTUP = 22;   // nejmenší vzdálenost středů symbolů

// úhel na kruhu se měří od vrcholu po směru hodinových ručiček
export const uhelVysky = (p) => (p.az < 180 ? -1 : 1) * (90 - p.alt);
export const uhelAzimutu = (p) => p.az - 180;

const bod = (s, r, u) => [s[0] + r * Math.sin(u * RAD), s[1] - r * Math.cos(u * RAD)];
const xy = (b) => `${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
const text = (b, t, trida) => `<text x="${b[0].toFixed(1)}" y="${(b[1] + 5).toFixed(1)}" text-anchor="middle" class="${trida}">${t}</text>`;

/** Rozestoupí úhly dokola tak, aby mezi sousedy bylo aspoň min stupňů. */
export function rozmisti(uhly, min) {
  const a = uhly.map((u, i) => ({ i, v: ((u % 360) + 360) % 360 })).sort((p, q) => p.v - q.v);
  const n = a.length;
  for (let kolo = 0; kolo < 200; kolo++) {
    let posun = 0;
    for (let i = 0; i < n && n > 1; i++) {
      const p = a[i], q = a[(i + 1) % n];
      const d = min - (q.v + (i + 1 === n ? 360 : 0) - p.v);
      if (d > 0.01) { p.v -= d / 2; q.v += d / 2; posun = Math.max(posun, d); }
    }
    if (!posun) break;
  }
  const v = [];
  for (const p of a) v[p.i] = p.v;
  return v;
}

function kruh(s, r, { polohy, uhel, vybrane, popisky, nazev, zem }) {
  let o = `<circle cx="${s[0]}" cy="${s[1]}" r="${r}" class="plocha"/>`;
  if (zem) o += `<path d="M${s[0] - r} ${s[1]}A${r} ${r} 0 0 0 ${s[0] + r} ${s[1]}Z" class="zem"/>`;
  let dilky = '';
  for (let a = 0; a < 360; a += 10) dilky += `M${xy(bod(s, r, a))}L${xy(bod(s, r - (a % 30 ? 5 : 10), a))}`;
  o += `<path d="${dilky}" class="dilky"/><circle cx="${s[0]}" cy="${s[1]}" r="${r}" class="obvod"/>`;

  const klice = Object.keys(polohy), uhly = klice.map((k) => uhel(polohy[k]));
  const misto = rozmisti(uhly, 2 * Math.asin(ROZESTUP / 2 / (r + VEN)) / RAD);
  if (polohy[vybrane]) {
    o += `<path d="M${xy(s)}L${xy(bod(s, r, uhel(polohy[vybrane])))}" class="paprsek"/>`;
  }
  o += text([s[0], s[1] + r * 0.4], nazev, 'popis');
  for (const [u, t, trida] of popisky) o += text(bod(s, r - 20, u), t, trida);

  klice.forEach((k, i) => {
    const c = bod(s, r + VEN, misto[i]);
    o += `<g data-teleso="${k}" class="teleso${polohy[k].alt < 0 ? ' pod' : ''}">`
      + `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${VYBER}" class="${k === vybrane ? 'vyber' : 'dotyk'}"/>`
      + `<path d="M${xy(bod(s, r - 5, uhly[i]))}L${xy(bod(s, r + 4, uhly[i]))}L${xy(bod(s, r + VEN - 9, misto[i]))}"`
      + ` fill="none" stroke="${BARVY[k]}" stroke-width="1.8"/>${symbol(k, c[0], c[1], 0.8)}</g>`;
  });
  return o;
}

export function kruhy(polohy, vybrane, sirka) {
  const okraj = VEN + VYBER + 1;
  const r = Math.min(170, Math.floor(sirka / 4 - okraj));
  const y = r + okraj, vyska = 2 * y;
  const a = kruh([sirka / 4, y], r, {
    polohy, vybrane, uhel: uhelVysky, nazev: 'výška', zem: true,
    popisky: [[-74, 'V', 'strana'], [74, 'Z', 'strana']],
  });
  const b = kruh([sirka * 3 / 4, y], r, {
    polohy, vybrane, uhel: uhelAzimutu, nazev: 'azimut',
    // v malém kruhu by se sever překryl s nápisem
    popisky: [[0, 'J', 'strana jih'], [90, 'Z', 'strana'], [-90, 'V', 'strana'], ...(r < 58 ? [] : [[180, 'S', 'strana']])],
  });
  return `<svg viewBox="0 0 ${sirka} ${vyska}" width="${sirka}" height="${vyska}" role="img"`
    + ` aria-label="Kruh výšky a kruh azimutu, stejné údaje jsou v tabulce těles">${a}${b}</svg>`;
}
