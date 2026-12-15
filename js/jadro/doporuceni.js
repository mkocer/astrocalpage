// Doporučené cíle pro triedr: nejsnazší deep-sky objekty v daném okamžiku.

import { odstup } from './objekty.js';
import { OBLOHY } from './hvezdy.js';

export const POCET = 6;
export const TMA = -8;          // °, Slunce níž: obloha je dost tmavá na deep-sky triedrem
const NEJNIZ = 15;              // °, níž vadí opar a světlo nad obzorem
const MESIC_BLIZKO = 20;        // °, blíž k svítícímu Měsíci se slabé objekty ztrácejí
const ROZPTYLENE = ['galaxy', 'nebula', 'globular_cluster'];   // plošně slabé, Měsíc jim vadí nejvíc

const omez = (x, a, b) => Math.min(b, Math.max(a, x));

/** Jasnost: do 4 mag naplno, k 8 mag skoro nic. */
const jasnost = (mag) => omez((8 - mag) / 4, 0.1, 1);

/** Velikost v minutách: drobné objekty triedr nerozliší, přes 4° se nevejdou do zorného pole. */
function velikost(v) {
  const r = v ? Math.max(...v) : 5;
  return omez(0.3 + 0.7 * r / 20, 0.3, 1) * (r > 250 ? 0.7 : 1);
}

/** Výška: pohodlně 25–70°, níž vadí opar, k zenitu se triedrem míří špatně. */
function vyska(alt) {
  if (alt < NEJNIZ) return 0;
  if (alt < 25) return 0.5 + 0.5 * (alt - NEJNIZ) / (25 - NEJNIZ);
  if (alt <= 70) return 1;
  return 1 - 0.3 * (alt - 70) / 20;
}

/** Svit Měsíce nad obzorem: plošně slabé objekty a vše v jeho blízkosti ustoupí. */
function mesicem(o, mesic) {
  if (!mesic || mesic.alt < 0 || mesic.osvetleni < 0.1) return 1;
  // jasným mlhovinám a galaxiím (M42, M31) vadí málo, slabým (M81) hodně
  let k = ROZPTYLENE.includes(o.druh) ? 1 - 0.5 * mesic.osvetleni * omez((o.mag - 3) / 3, 0, 1) : 1;
  const d = odstup(o, mesic);
  if (d < MESIC_BLIZKO && mesic.osvetleni > 0.3) k *= Math.max(0.2, d / MESIC_BLIZKO);
  return k;
}

/** Skóre 0–1 objektu s polohou {alt, az}, jasností mag, velikostí, druhem a příznakem tezsi; ze světlejší oblohy jsou objekty jako slabší. */
export function skore(o, mesic, obloha = 'tmave') {
  if (o.mag === null || o.mag === undefined || o.dalekohled) return 0;
  return jasnost(o.mag - (OBLOHY[obloha] ?? 0)) * velikost(o.velikost) * vyska(o.alt) * (o.tezsi ? 0.5 : 1) * mesicem(o, mesic);
}

/**
 * Nejlepší cíle z objektů nad obzorem: [{…objekt, skore}], nejlepší první.
 * slunce {alt}: za světla nic; mesic {alt, az, osvetleni} nebo null; obloha tmave, predmesti, mesto.
 */
export function doporucene(objekty, slunce, mesic, obloha = 'tmave', pocet = POCET) {
  if (slunce.alt > TMA) return [];
  return objekty.map((o) => ({ ...o, skore: skore(o, mesic, obloha) }))
    .filter((o) => o.skore > 0.15)
    .sort((a, b) => b.skore - a.skore)
    .slice(0, pocet);
}
