// Večerní pás: jeden řádek plakátu od poledne do poledne. Ukazatel času kreslí obrazovka zvlášť.

import { prunik } from '../jadro/pruchody.js';
import { mistni } from '../jadro/cas.js';
import { PLANETY } from '../jadro/vecer.js';
import { BARVY } from './symboly.js';

export const PAS = { nahore: 24, vyska: 70 };

/** navic: {viditelna, barva} přidá pod planety řádek vybraného objektu. */
export function pas(v, tz, sirka, navic = null) {
  const x = (t) => (t - v.od) / (v.do - v.od) * sirka;
  const { nahore: y, vyska: h } = PAS;
  const plochy = (useky, trida) => useky.map(([a, b]) =>
    `<rect x="${x(a).toFixed(1)}" y="${y}" width="${(x(b) - x(a)).toFixed(1)}" height="${h}" class="${trida}"/>`).join('');

  let o = `<rect width="${sirka}" height="${h}" y="${y}" class="p-den"/>`
    + plochy(v.slunce.podObzorem, 'p-obcansky') + plochy(v.slunce.obcansky, 'p-nauticky')
    + plochy(v.slunce.nauticky, 'p-astronomicky') + plochy(v.slunce.noc, 'p-noc')
    + plochy(prunik(v.slunce.noc, v.mesic.nadObzorem), 'p-mesicnoc');

  const radky = PLANETY.map((k) => ({ viditelna: v.telesa[k].viditelna, barva: BARVY[k] }));
  if (navic) radky.push(navic);
  radky.forEach(({ viditelna, barva }, i) => {
    const py = y + (navic ? 7.5 + i * 11 : 9 + i * 13);
    for (const [a, b] of prunik(viditelna, [[v.od, v.do]])) {
      const d = `M${(x(a) + 2).toFixed(1)} ${py}H${(x(b) - 2).toFixed(1)}`;
      o += `<path d="${d}" class="lem"/><path d="${d}" style="stroke:${barva}" class="cara"/>`;
    }
  });

  // popisek každé třetí hodiny místního času, i při změně času
  for (let t = v.od + 3600; t < v.do; t += 3600) {
    const { h: hodina } = mistni(t, tz);
    if (hodina % 3 === 0 && hodina !== 12) o += `<text x="${x(t).toFixed(1)}" y="16" text-anchor="middle" class="popis">${hodina}</text>`;
  }
  const celkem = y + h;
  return `<svg viewBox="0 0 ${sirka} ${celkem}" width="${sirka}" height="${celkem}" aria-hidden="true">${o}</svg>`;
}
