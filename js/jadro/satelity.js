// Umělé družice z drah TLE (CelesTrak): poloha modelem SGP4, osvětlení Sluncem, jasnost a přelety. Bez DOM.
// SGP4 dává polohu v soustavě TEME; od pravého rovníku data se liší o rovnici ekvinokcií (do 20″), to se zanedbá.

import { twoline2satrec } from '../vendor/sgp4/io.js';
import { sgp4 } from '../vendor/sgp4/propagation/sgp4.js';
import { normalizuj } from './mista.js';

const ZEME_KM = 6378.137;
const KROK = 30;          // s, krok hledání přeletů; nejkratší přelet nad obzorem trvá déle
const JEMNE = 5;          // s, krok, po kterém se v přeletu hledá, kdy je družice vidět
const NAD = 0;            // °, obzor pro přelet (bez lomu světla, ten je u družic zanedbatelný)
const PRIPOJENA = 5;     // km; blíž ke stanici je modul nebo připojená loď

// Standardní jasnost (mag ve vzdálenosti 1000 km při polovičním osvětlení) podle katalogového čísla
const STANDARDNI = { 25544: -1.8, 48274: -0.8 };   // ISS, Tchien-kung (modul Tchien-che)
// České názvy hlavních stanic; ostatní mají název z katalogu
const NAZVY = { 25544: 'ISS', 48274: 'Tchien-kung' };

/** Řádek TLE daného čísla se správnou délkou a kontrolním součtem (číslice, minus za 1, modulo 10). */
function radekTle(r, c) {
  if (r.length < 69 || r[0] !== c || r[1] !== ' ') return false;
  let soucet = 0;
  for (const z of r.slice(0, 68)) soucet += z === '-' ? 1 : z >= '0' && z <= '9' ? Number(z) : 0;
  return soucet % 10 === Number(r[68]);
}

/** Text ve formátu TLE (název a dva řádky) na seznam družic; vadné záznamy vynechá. Každá družice jen jednou. */
export function satelityZeSouboru(text) {
  const radky = text.split(/\r?\n/).map((r) => r.trimEnd()).filter(Boolean), vysledek = new Map();
  for (let i = 0; i + 2 < radky.length; i++) {
    const [n, a, b] = [radky[i], radky[i + 1], radky[i + 2]];
    if (!radekTle(a, '1') || !radekTle(b, '2') || radekTle(n, '1') || radekTle(n, '2')) continue;
    const cislo = Number(a.slice(2, 7));
    if (vysledek.has(cislo)) continue;
    const zaznam = twoline2satrec(a, b);
    if (zaznam.error || !Number.isFinite(zaznam.no) || !Number.isFinite(zaznam.jdsatepoch)) continue;
    const katalog = n.replace(/^0 /, '').trim();
    vysledek.set(cislo, {
      cislo, katalog, nazev: NAZVY[cislo] ?? katalog, zaznam,
      epocha: (zaznam.jdsatepoch - 2440587.5) * 86400,
      standardni: STANDARDNI[cislo] ?? null,
      stanice: cislo in NAZVY,
    });
    i += 2;
  }
  // moduly a lodě připojené ke stanici mají vlastní záznam se stejnou polohou: patří ke stanici, samostatně ne
  const stanice = [...vysledek.values()].filter((s) => s.stanice);
  return [...vysledek.values()].filter((s) => s.stanice || !stanice.some((t) => {
    const cas = t.epocha, a = polohaDruzice(s, cas), b = polohaDruzice(t, cas);
    return a && b && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < PRIPOJENA;
  }));
}

/** Geocentrická poloha v km v čase cas (s UTC), nebo null, když model selže (družice zanikla). */
export function polohaDruzice(s, cas) {
  const r = sgp4(s.zaznam, (cas / 86400 + 2440587.5 - s.zaznam.jdsatepoch) * 1440);
  return r && r.position ? [r.position.x, r.position.y, r.position.z] : null;
}

/** Těleso pro Efemerida.poloha: vektor od středu Země v km. */
export const telesoDruzice = (s) => ({ geocentricky: (cas) => polohaDruzice(s, cas) ?? [NaN, NaN, NaN] });

/** Je družice na Slunci? Stín Země jako válec stačí, polostín trvá jen pár sekund. */
export function naSlunci(r, slunce) {
  const d = Math.hypot(...slunce), s = slunce.map((x) => x / d);
  const p = r[0] * s[0] + r[1] * s[1] + r[2] * s[2];
  return p > 0 || Math.hypot(r[0] - p * s[0], r[1] - p * s[1], r[2] - p * s[2]) > ZEME_KM;
}

/** Odhad jasnosti z standardní jasnosti, vzdálenosti a fázového úhlu (difúzní koule), nebo null. */
export function jasnostDruzice(s, r, odPozorovatele, slunce) {
  if (s.standardni === null) return null;
  const vzd = Math.hypot(...odPozorovatele);
  const kS = slunce.map((x, i) => x - r[i]), kP = odPozorovatele.map((x) => -x);
  const cos = (kS[0] * kP[0] + kS[1] * kP[1] + kS[2] * kP[2]) / Math.hypot(...kS) / vzd;
  const f = Math.acos(Math.max(-1, Math.min(1, cos)));
  const faze = (Math.sin(f) + (Math.PI - f) * Math.cos(f));   // π·F(φ), při 90° rovno 1
  return s.standardni + 5 * Math.log10(vzd / 1000) - 2.5 * Math.log10(Math.max(faze, 1e-3));
}

/**
 * Stav družice v čase cas pro místo: výška, azimut, vzdálenost, na Slunci, jasnost.
 * efem dává Slunce a hvězdný čas, misto je pozorovatel z efemerida.pozorovatel.
 */
export function druziceVCase(efem, misto, s, cas) {
  const r = polohaDruzice(s, cas);
  if (!r) return null;
  const p = efem.poloha(misto, { geocentricky: () => r }, cas);
  const slunce = efem.geocentricky('sun', cas);
  const l = efem.hvezdnyCas(cas) * 15 * Math.PI / 180 + misto.lon;
  const od = [r[0] - misto.odOsy * Math.cos(l), r[1] - misto.odOsy * Math.sin(l), r[2] - misto.odRovniku];
  const svitit = naSlunci(r, slunce);
  return { ...p, naSlunci: svitit, mag: svitit ? jasnostDruzice(s, r, od, slunce) : null };
}

/** Bod, kde funkce f (rostoucí nebo klesající) mění znaménko mezi a a b, půlením na sekundu. */
function prechod(f, a, b) {
  let fa = f(a);
  while (b - a > 1) {
    const m = (a + b) / 2, fm = f(m);
    if (fm >= 0 === fa >= 0) { a = m; fa = fm; } else b = m;
  }
  return (a + b) / 2;
}

/**
 * Přelety nad obzorem v intervalu od–do: [{od, do, vrchol: {cas, alt, az}, vychodAz, zapadAz, viditelne: [[od, do], …], mag,
 * a když je družice vidět, i zacatek, nejvys a konec viditelné části: {cas, alt, az}, konec navíc stin (zmizí ve stínu Země)}].
 * Vidět je družice na Slunci, výš než mezVysky a se Sluncem pod sunPod. Přelet, který začal dřív nebo skončí později,
 * má od nebo do na kraji intervalu.
 */
export function prelety(efem, misto, s, od, do_, { mezVysky = 10, sunPod = -6 } = {}) {
  const vyska = (t) => { const r = polohaDruzice(s, t); return r ? efem.poloha(misto, { geocentricky: () => r }, t).alt - NAD : -90; };
  const vysledek = [];
  let t0 = od, h0 = vyska(od), zacatek = h0 >= 0 ? od : null;
  for (let t = od + KROK; t0 < do_; t += KROK) {
    const t1 = Math.min(t, do_), h1 = vyska(t1);
    if (h0 < 0 && h1 >= 0) zacatek = prechod(vyska, t0, t1);
    if (h0 >= 0 && h1 < 0 && zacatek !== null) { vysledek.push([zacatek, prechod(vyska, t0, t1)]); zacatek = null; }
    t0 = t1; h0 = h1;
  }
  if (zacatek !== null) vysledek.push([zacatek, do_]);
  return vysledek.map(([a, b]) => popisPreletu(efem, misto, s, a, b, mezVysky, sunPod));
}

function popisPreletu(efem, misto, s, a, b, mezVysky, sunPod) {
  let vrchol = null, mag = null, nejvys = null;
  const viditelne = [];
  let usek = null;
  for (let t = a; ; t = Math.min(t + JEMNE, b)) {
    const d = druziceVCase(efem, misto, s, t);
    if (d && (!vrchol || d.alt > vrchol.alt)) vrchol = { cas: t, alt: d.alt, az: d.az };
    const vidi = d && d.naSlunci && d.alt >= mezVysky && efem.poloha(misto, 'sun', t).alt < sunPod;
    if (vidi) {
      if (!usek) usek = [t, t];
      usek[1] = t;
      if (!nejvys || d.alt > nejvys.alt) nejvys = { cas: t, alt: d.alt, az: d.az };
      if (d.mag !== null && (mag === null || d.mag < mag)) mag = d.mag;
    } else if (usek) { viditelne.push(usek); usek = null; }
    if (t >= b) break;
  }
  if (usek) viditelne.push(usek);
  const kde = (t) => druziceVCase(efem, misto, s, t)?.az ?? null;
  const prelet = { od: a, do: b, vrchol, vychodAz: kde(a), zapadAz: kde(b), viditelne, mag };
  if (viditelne.length) {
    const bod = (t) => { const d = druziceVCase(efem, misto, s, t); return { cas: t, alt: d.alt, az: d.az }; };
    const konec = viditelne.at(-1)[1], za = druziceVCase(efem, misto, s, Math.min(konec + JEMNE, b));
    Object.assign(prelet, { zacatek: bod(viditelne[0][0]), nejvys, konec: { ...bod(konec), stin: Boolean(za && !za.naSlunci) } });
  }
  return prelet;
}

/** Dráha přeletu po obloze jako body {alt, az, cas, naSlunci} po krocích, pro kresbu. */
export function drahaPreletu(efem, misto, s, prelet, krok = 10) {
  const casy = [];
  for (let t = prelet.od; t < prelet.do; t += krok) casy.push(t);
  casy.push(prelet.do);
  return casy.map((t) => { const d = druziceVCase(efem, misto, s, t); return d && { alt: d.alt, az: d.az, cas: t, naSlunci: d.naSlunci }; }).filter(Boolean);
}

/** Slova pro hledání: český název, katalogový název a jeho části, katalogové číslo. */
export const hledatDruzici = (s) => [...new Set([normalizuj(s.nazev), normalizuj(s.katalog), ...s.katalog.split(/[\s()/-]+/).map(normalizuj).filter(Boolean), String(s.cislo)])];
