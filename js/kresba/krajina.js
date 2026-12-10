// Vymyšlená jihočeská krajina na obzoru Skyview: vzdálené kopce s Kletí, bližší hřbety, pás s lesem
// a dvě věže (zámecká věž jako v Českém Krumlově, Černá věž jako v Českých Budějovicích).
// Krajina je jen pro představu, nezávisí na zvoleném místě. Výšky jsou ve stupních nad obzorem.

import { RAD } from '../jadro/efemerida.js';

const KROK = 0.05;      // ° azimutu mezi body profilu
const MERITKO = 1.8;   // zvětšení všech výšek; Kleť se stožárem pak měří asi 4,5°

/** Pseudonáhodná čísla 0..1 se stálým semínkem, ať krajina vypadá pokaždé stejně. */
function nahoda(seminko) {
  let a = seminko >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hladké vlnění: součet sinusů s danými frekvencemi (za obrátku), amplitudami a fázemi. */
const vlny = (az, slozky) => slozky.reduce((s, [f, a, p]) => s + a * Math.sin(f * az * RAD + p), 0);

// Tvary jako lomené čáry [odchylka azimutu, výška] ve stupních.
// Kleť od Budějovic: široký masiv s plochým vrcholem, rozhledna, vysílač a kopule hvězdárny.
const KLET = { az: 245, body: [
  [-12, 0], [-9, 0.35], [-6.5, 0.7], [-4.5, 1.02], [-3, 1.3], [-1.8, 1.5], [-0.9, 1.62], [-0.3, 1.67],
  // rozhledna
  [-0.17, 1.68], [-0.17, 1.76], [-0.155, 1.79], [-0.14, 1.76], [-0.14, 1.68],
  // vysílač: stožár s nástavcem
  [0.1, 1.68], [0.112, 1.68], [0.116, 1.86], [0.12, 1.98], [0.124, 1.86], [0.128, 1.68],
  // hvězdárna s kopulemi
  [0.4, 1.67], [0.41, 1.7], [0.425, 1.715], [0.44, 1.7], [0.45, 1.67], [0.52, 1.665], [0.53, 1.69], [0.54, 1.7], [0.55, 1.69], [0.56, 1.66],
  [1, 1.62], [2, 1.47], [3.2, 1.2], [4.5, 0.9], [6, 0.62], [8, 0.38], [10, 0.2], [12, 0],
] };

// Zámek s válcovou věží: ochoz s arkádou, zúžené patro, cibulová báň s lucernou
const KRUMLOV = { az: 205, body: [
  [-1.9, 0], [-1.9, 0.55], [-1.75, 0.68], [-0.9, 0.68], [-0.9, 0.62], [-0.2, 0.62],
  [-0.17, 0.62], [-0.17, 1.42], [-0.21, 1.44], [-0.21, 1.52], [-0.15, 1.52], [-0.14, 1.78],
  [-0.12, 1.8], [-0.1, 1.88], [-0.06, 1.95], [-0.035, 1.97], [-0.03, 2.03], [-0.02, 2.08], [-0.01, 2.12], [0, 2.25],
  [0.01, 2.12], [0.02, 2.08], [0.03, 2.03], [0.035, 1.97], [0.06, 1.95], [0.1, 1.88], [0.12, 1.8],
  [0.14, 1.78], [0.15, 1.52], [0.21, 1.52], [0.21, 1.44], [0.17, 1.42], [0.17, 0.62],
  [0.2, 0.62], [0.2, 0.7], [0.5, 0.86], [0.8, 0.7], [1.3, 0.7], [1.3, 0.5], [1.5, 0.4], [1.5, 0],
] };

// Čtyřhranná věž s ochozem, střecha s nárožními věžičkami a lucernou; kolem střechy domů
const CERNA_VEZ = { az: 150, body: [
  [-1.4, 0], [-1.4, 0.38], [-1.2, 0.5], [-1.0, 0.38], [-0.8, 0.42], [-0.65, 0.55], [-0.5, 0.42], [-0.14, 0.42],
  [-0.13, 0.42], [-0.13, 1.4], [-0.16, 1.41], [-0.16, 1.48], [-0.13, 1.48], [-0.13, 1.54],
  // nárožní věžička, zvonovitá střecha, lucerna a makovice
  [-0.13, 1.6], [-0.12, 1.66], [-0.11, 1.6], [-0.105, 1.6], [-0.09, 1.68], [-0.07, 1.74], [-0.05, 1.77],
  [-0.045, 1.77], [-0.045, 1.83], [-0.05, 1.84], [-0.035, 1.88], [-0.02, 1.9], [-0.012, 1.93], [-0.01, 1.97], [0, 2.02],
  [0.01, 1.97], [0.012, 1.93], [0.02, 1.9], [0.035, 1.88], [0.05, 1.84], [0.045, 1.83], [0.045, 1.77],
  [0.05, 1.77], [0.07, 1.74], [0.09, 1.68], [0.105, 1.6], [0.11, 1.6], [0.12, 1.66], [0.13, 1.6],
  [0.13, 1.54], [0.13, 1.48], [0.16, 1.48], [0.16, 1.41], [0.13, 1.4], [0.13, 0.42],
  [0.3, 0.42], [0.3, 0.6], [0.55, 0.72], [0.8, 0.6], [0.8, 0.45], [1.1, 0.45], [1.25, 0.35], [1.4, 0.3], [1.4, 0],
] };

/** Hodnota lomené čáry tvaru v azimutu az, nebo null mimo tvar. */
function tvar(t, az) {
  let x = ((az - t.az + 540) % 360) - 180;
  const b = t.body;
  if (x < b[0][0] || x > b[b.length - 1][0]) return null;
  for (let i = 1; i < b.length; i++) {
    if (x <= b[i][0]) {
      const [x0, y0] = b[i - 1], [x1, y1] = b[i];
      return x1 === x0 ? Math.max(y0, y1) : y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
  }
  return null;
}

/** Profil s body i ve zlomech tvarů, aby věže nebyly rozmazané krokem profilu. */
function slozProfil(vyska, tvary) {
  const az = [];
  for (let i = 0; i < 360 / KROK; i++) az.push(i * KROK);
  for (const t of tvary) for (const [x] of t.body) az.push((t.az + x + 360) % 360, (t.az + x + 360.0001) % 360);
  az.sort((a, b) => a - b);
  az.push(360);   // uzavře kruh, jinak by mezi 359,95° a 0° zůstala mezera
  return az.map((a) => [a, MERITKO * vyska(a % 360)]);
}

/** Les: smrky jako trojúhelníky v pásech podle hladkého vlnění, mezi pásy pole a louky. */
function les(seminko, vyska, rozestup, pasy) {
  const r = nahoda(seminko), stromy = [];
  for (let az = -1; az < 361; az += rozestup * (0.5 + r())) stromy.push([az, vyska * (0.6 + 0.4 * r()), vyska * (0.22 + 0.12 * r())]);
  return (az) => {
    const pas = vlny(az, pasy);
    if (pas < 0.1) return 0;
    const plny = Math.min(1, (pas - 0.1) / 0.25);
    let lo = 0, hi = stromy.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (stromy[m][0] < az - 0.5) lo = m + 1; else hi = m; }
    let h = 0;
    for (let i = lo; i < stromy.length && stromy[i][0] <= az + 0.5; i++) {
      const [s, v, w] = stromy[i], d = Math.abs(az - s);
      if (d < w) h = Math.max(h, v * plny * (1 - d / w));
    }
    return h;
  };
}

let profily = null;

/** Tři profily [[azimut, výška], …] od nejvzdálenějšího: kopce s Kletí, bližší hřbety a pás s lesem a věžemi. */
export function krajina() {
  if (profily) return profily;
  const daleko = (az) => Math.max(0.15, 0.6 + vlny(az, [[2, 0.3, 1.1], [3, 0.2, 0.3], [7, 0.15, 2.3], [13, 0.08, 0.4], [29, 0.03, 1.9]]), tvar(KLET, az) ?? 0);
  const lesStred = les(7, 0.1, 0.07, [[4, 1, 2.4], [9, 0.6, 0.2], [19, 0.3, 2.8]]);
  const stred = (az) => Math.max(0.1, 0.4 + vlny(az, [[3, 0.25, 2.6], [5, 0.18, 0.5], [11, 0.1, 1.2], [23, 0.04, 0.3]]) + lesStred(az));
  const lesBlizko = les(2026, 0.32, 0.11, [[5, 1, 0.7], [11, 0.6, 2.1], [23, 0.3, 1.3]]);
  const blizko = (az) => {
    const zem = 0.18 + vlny(az, [[3, 0.1, 2.0], [6, 0.07, 0.9], [17, 0.04, 1.4]]);
    for (const t of [KRUMLOV, CERNA_VEZ]) {
      const v = tvar(t, az);
      if (v != null) return Math.max(0.05, zem + v);
    }
    return Math.max(0.05, zem + lesBlizko(az));
  };
  profily = [slozProfil(daleko, [KLET]), slozProfil(stred, []), slozProfil(blizko, [KRUMLOV, CERNA_VEZ])];
  return profily;
}

export const TVARY = { KLET, KRUMLOV, CERNA_VEZ };
