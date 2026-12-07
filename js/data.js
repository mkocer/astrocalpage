// Jediné místo, kde web čte soubory s daty.

import { Efemerida } from './jadro/efemerida.js';

export const ROKY = [2026, 2027];

async function json(jmeno) {
  const o = await fetch(new URL(`../data/${jmeno}`, import.meta.url));
  if (!o.ok) throw new Error(`Soubor ${jmeno} se nepodařilo načíst (${o.status}).`);
  return o.json();
}

const efemeridy = new Map();

/** Tabulka poloh pro rok; opakované volání nic nestahuje, po chybě se zkusí znovu. */
export function efemerida(rok) {
  if (!efemeridy.has(rok)) {
    const p = json(`polohy-${rok}.json`).then((t) => new Efemerida(t));
    p.catch(() => efemeridy.delete(rok));
    efemeridy.set(rok, p);
  }
  return efemeridy.get(rok);
}

export const pravidla = () => json('pravidla.json');

/** Výchozí místo, než půjde zvolit vlastní. */
export const VYCHOZI_MISTO = {
  name: 'České Budějovice', lat: 48.97891, lon: 14.47779, elevation_m: 387, tz: 'Europe/Prague',
};
