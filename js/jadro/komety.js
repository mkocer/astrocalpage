// Komety: dráhové prvky ze souboru Minor Planet Center a poloha z nich. Bez DOM.
// Soubor stahuje zařízení uživatele, do repozitáře ani na web nepatří (MPC ho nedovoluje šířit).

import { RAD, interpoluj } from './efemerida.js';
import { normalizuj } from './mista.js';

export const AU = 149597870.7;
const SVETLO = 173.1446326846693;    // au za den
const GAUSS = 0.01720209895;
const TT = 69.184;                   // o kolik sekund je terestrický čas před UTC
const SKLON = 84381.448 / 3600 * RAD;   // sklon ekliptiky J2000
const VTERINA = RAD / 3600;

const juliansky = (cas) => (cas + TT) / 86400 + 2440587.5;
const cislo = (s) => (s.trim() && Number.isFinite(Number(s)) ? Number(s) : null);

/** Jeden řádek souboru Soft00Cmt.txt, nebo null, když v něm dráha není. */
export function drahaKomety(radek) {
  const n = (a, b) => cislo(radek.slice(a, b));
  const [rok, mesic, den, q, e, w, uzel, sklon] = [n(14, 18), n(19, 21), n(22, 29), n(30, 39), n(41, 49), n(51, 59), n(61, 69), n(71, 79)];
  // název přichází z cizího serveru a vypisuje se do stránky
  const nazev = radek.slice(102, 158).replace(/[<>&"]/g, '').trim();
  if ([rok, mesic, den, q, e, w, uzel, sklon].includes(null) || !(q > 0) || !(e >= 0) || !nazev) return null;
  return {
    nazev, q, e, w: w * RAD, uzel: uzel * RAD, sklon: sklon * RAD,
    prisluni: Date.UTC(rok, mesic - 1, 1) / 86400000 + 2440587.5 + den - 1,
    H: n(91, 95), K: n(96, 100),
  };
}

/** Celý soubor; když nevypadá jako seznam komet, chyba. */
export function kometyZeSouboru(text) {
  const v = text.split(/\r?\n/).map(drahaKomety).filter(Boolean);
  if (v.length < 50) throw new Error('Soubor neobsahuje seznam komet');
  return v;
}

function otoc([x, y, z], uhel, osa) {
  const c = Math.cos(uhel), s = Math.sin(uhel);
  if (osa === 'x') return [x, c * y + s * z, c * z - s * y];
  return osa === 'y' ? [c * x - s * z, y, s * x + c * z] : [c * x + s * y, c * y - s * x, z];
}

/** Stumpffovy funkce c2 a c3. */
function stumpff(z) {
  if (z > 1e-3) { const s = Math.sqrt(z); return [(1 - Math.cos(s)) / z, (s - Math.sin(s)) / (s * z)]; }
  if (z < -1e-3) { const s = Math.sqrt(-z); return [(1 - Math.cosh(s)) / z, (Math.sinh(s) - s) / (s * -z)]; }
  return [1 / 2 - z / 24 + z * z / 720, 1 / 6 - z / 120 + z * z / 5040];
}

/** Poloha vůči Slunci v au k rovníku data. Univerzální proměnná: jedna rovnice pro elipsu, parabolu i hyperbolu. */
function odSlunce(d, jd) {
  const alfa = (1 - d.e) / d.q;
  let dt = jd - d.prisluni;
  if (alfa > 0) {   // u krátké elipsy stačí nejbližší průchod přísluním
    const obeh = 2 * Math.PI / GAUSS / alfa ** 1.5;
    dt -= obeh * Math.round(dt / obeh);
  }
  const cil = GAUSS * Math.abs(dt), znamenko = dt < 0 ? -1 : 1;
  const f = (s) => d.q * s + d.e * s ** 3 * stumpff(alfa * s * s)[1] - cil;   // rostoucí
  let a = 0, b = 1;
  while (f(b) < 0) b *= 2;
  for (let i = 0; i < 55; i++) { const m = (a + b) / 2; if (f(m) < 0) a = m; else b = m; }
  const s = (a + b) / 2, [c2, c3] = stumpff(alfa * s * s);
  let v = [d.q - s * s * c2, znamenko * (cil - s ** 3 * c3) * Math.sqrt((1 + d.e) / d.q), 0];
  v = otoc(otoc(otoc(otoc(v, -d.w, 'z'), -d.sklon, 'x'), -d.uzel, 'z'), -SKLON, 'x');
  // precese z J2000 k datu
  const t = (jd - 2451545) / 36525;
  v = otoc(v, -(2306.2181 * t + 0.30188 * t * t) * VTERINA, 'z');
  v = otoc(v, (2004.3109 * t - 0.42665 * t * t) * VTERINA, 'y');
  return otoc(v, -(2306.2181 * t + 1.09468 * t * t) * VTERINA, 'z');
}

/** Kometa v daném čase: geocentrický vektor v km, vzdálenosti v au a odhad jasnosti (null, když prvky chybí). */
export function kometa(efem, d, cas) {
  const jd = juliansky(cas), slunce = efem.geocentricky('sun', cas).map((x) => x / AU);
  let h, g, odZeme = 0;
  for (let i = 0; i < 3; i++) {   // světlo letí od komety k nám
    h = odSlunce(d, jd - odZeme / SVETLO);
    g = h.map((x, j) => x + slunce[j]);
    odZeme = Math.hypot(...g);
  }
  const r = Math.hypot(...h);
  return {
    km: g.map((x) => x * AU), odZeme, odSlunce: r,
    mag: d.H === null || d.K === null ? null : d.H + 5 * Math.log10(odZeme) + 2.5 * d.K * Math.log10(r),
  };
}

const KROK = 43200, PRESAH = 4;

/** Těleso pro výpočet jedné noci: poloha komety se spočítá po 12 hodinách a mezi nimi interpoluje. */
export function kometaNoci(efem, d, noc) {
  const od = noc.od - PRESAH * KROK, body = [];
  for (let t = od; t <= noc.do + (PRESAH + 2) * KROK; t += KROK) body.push(kometa(efem, d, t).km);
  const osy = [0, 1, 2].map((i) => body.map((b) => b[i]));
  return { geocentricky: (cas) => osy.map((o) => interpoluj(o, (cas - od) / KROK)) };
}

/** Den přísluní v sekundách UTC od roku 1970. */
export const prisluni = (d) => (d.prisluni - 2440587.5) * 86400 - TT;

export const hledatKometu = (d) => [normalizuj(d.nazev), ...d.nazev.split(/[/()]/).map(normalizuj).filter(Boolean)];
