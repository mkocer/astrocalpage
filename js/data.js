// Jediné místo, kde web čte soubory s daty.

import { Efemerida } from './jadro/efemerida.js';
import { objekty } from './jadro/objekty.js';
import { obceCr, mestaEvropy, platneMisto } from './jadro/mista.js';

export const ROKY = [2026, 2027];

async function json(jmeno) {
  const o = await fetch(new URL(`../data/${jmeno}`, import.meta.url));
  if (!o.ok) throw new Error(`Soubor ${jmeno} se nepodařilo načíst (${o.status}).`);
  return o.json();
}

const ulozene = new Map();
/** Opakované volání nic nestahuje, po chybě se zkusí znovu. */
function jednou(klic, nacti) {
  if (!ulozene.has(klic)) {
    const p = nacti();
    p.catch(() => ulozene.delete(klic));
    ulozene.set(klic, p);
  }
  return ulozene.get(klic);
}

/** Tabulka poloh pro rok. */
export const efemerida = (rok) => jednou(rok, async () => new Efemerida(await json(`polohy-${rok}.json`)));
export const pravidla = () => json('pravidla.json');


/** Hvězdy a objekty pro triedr. */
export const nebeskeObjekty = () => jednou('objekty', async () => objekty(await json('objekty.json')));

export const ceskeObce = () => jednou('cr', async () => obceCr(await json('mista-cr.json')));

/** Velký soubor (340 kB), načítat až při hledání nebo určení polohy. */
export const evropskaMesta = () => jednou('evropa', async () => {
  const staty = new Intl.DisplayNames('cs', { type: 'region' });
  return mestaEvropy(await json('mista-evropa.json'), (kod) => staty.of(kod));
});

const VYCHOZI_MISTO = {
  name: 'České Budějovice', lat: 48.97891, lon: 14.47779, elevation_m: 387, tz: 'Europe/Prague',
};
const KLIC_MISTA = 'astrocal-misto';

/** Naposledy zvolené místo; zůstává jen v zařízení. */
export function ulozeneMisto() {
  try {
    const m = JSON.parse(localStorage.getItem(KLIC_MISTA));
    if (platneMisto(m)) return m;
  } catch { /* úložiště není dostupné nebo je poškozené */ }
  return VYCHOZI_MISTO;
}

export function ulozMisto({ name, lat, lon, elevation_m, tz }) {
  try {
    localStorage.setItem(KLIC_MISTA, JSON.stringify({ name, lat, lon, elevation_m, tz }));
  } catch { /* místo platí aspoň do zavření stránky */ }
}
