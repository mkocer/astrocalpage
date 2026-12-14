// Meteorické roje z jevy-ROK.json (pracovní seznam IMO). Bez DOM.
// Aktivita je udaná dny (UTC), maximum časem; radiant je poloha v maximu, během aktivity se posouvá asi o 1° za den.

import { normalizuj } from './mista.js';

const DEN = 86400;
const sekundy = (s) => Date.parse(s) / 1000;

/** Roje ze všech načtených roků; roj, který přechází přes Nový rok, je v obou souborech, počítá se jednou. */
export function rojeZeSouboru(soubory) {
  const roje = new Map();
  for (const d of soubory) {
    for (const r of d.meteor_showers ?? []) {
      const max = sekundy(r.peak);
      roje.set(`${r.code} ${Math.round(max / DEN)}`, {
        kod: r.code, nazev: r.nazev, od: sekundy(r.activity_start), do: sekundy(r.activity_end) + DEN, max,
        zhr: /^\d+$/.test(r.zhr) ? Number(r.zhr) : null, ra: r.radiant_ra, dec: r.radiant_dec, rychlost: r.v,
        mesic: r.moon_illum_at_peak ?? null,
      });
    }
  }
  return [...roje.values()].sort((a, b) => a.max - b.max);
}

const aktivni = (r, od, do_) => r.od < do_ && r.do > od;

/** Roje aktivní aspoň část doby od–do, nejbližší maximum první. */
export function aktivniRoje(roje, od, do_) {
  const stred = (od + do_) / 2;
  return roje.filter((r) => aktivni(r, od, do_)).sort((a, b) => Math.abs(a.max - stred) - Math.abs(b.max - stred));
}

/** Každý roj jednou: aktivní v době od–do, jinak nejbližší příští (nebo poslední v datech); {…roj, aktivni}, podle příští aktivity. */
export function rojeKDatu(roje, od, do_) {
  const podleKodu = new Map();
  for (const r of roje) {
    const nyni = aktivni(r, od, do_), byl = podleKodu.get(r.kod);
    const lepsi = !byl || (nyni && !byl.aktivni) || (!byl.aktivni && byl.od < do_ && r.od >= do_);
    if (lepsi) podleKodu.set(r.kod, { ...r, aktivni: nyni });
  }
  return [...podleKodu.values()].sort((a, b) => b.aktivni - a.aktivni || a.od - b.od);
}

/** Radiant roje jako objekt pro mapu, hledání a výběr; poloha stejná pro všechny roky (J2000, přesnost asi 1°). */
export function rojJakoObjekt(r, roky) {
  return {
    klic: `roj-${r.kod.toLowerCase()}-${Math.round(r.max / DEN)}`, nazev: r.nazev, druh: 'meteor', druhText: 'meteorický roj', skupina: 'roje',
    oznaceni: [r.kod], souhvezdi: '', mag: null, velikost: null, tezsi: false, pozn: '',
    pos: Object.fromEntries(roky.map((rok) => [rok, [r.ra, r.dec]])),
    hledat: [r.nazev, r.kod, 'meteory', 'meteoricky roj'].map(normalizuj), roj: r,
  };
}
