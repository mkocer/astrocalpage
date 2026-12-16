// Planety zblízka: úhlová velikost, fáze, natočení osy a centrální poledník. Bez DOM.
// Póly a rotace podle IAU (zpráva pracovní skupiny WGCCRE 2009/2015, bez drobných periodických členů),
// precese podle IAU 1976 (Lieske); nutace se zanedbává (do 20″ v natočení, v kresbě neznatelné).

import { RAD } from './efemerida.js';

export const TT = 69.2;                 // s, terestrický čas minus UTC (2025–2035 stačí konstanta)
export const SVETLO = 299792.458;       // km/s
const J2000 = 2451545.0;
const jd = (cas) => cas / 86400 + 2440587.5;

/** Matice precese z ICRF (J2000) k střednímu rovníku a ekvinokciu data. */
export function precese(cas) {
  const T = (jd(cas + TT) - J2000) / 36525, s = RAD / 3600;
  const zeta = (2306.2181 * T + 0.30188 * T * T) * s, z = (2306.2181 * T + 1.09468 * T * T) * s, th = (2004.3109 * T - 0.42665 * T * T) * s;
  const [cz, sz, cZ, sZ, ct, st] = [Math.cos(zeta), Math.sin(zeta), Math.cos(z), Math.sin(z), Math.cos(th), Math.sin(th)];
  return [
    [cZ * ct * cz - sZ * sz, -cZ * ct * sz - sZ * cz, -cZ * st],
    [sZ * ct * cz + cZ * sz, -sZ * ct * sz + cZ * cz, -sZ * st],
    [st * cz, -st * sz, ct],
  ];
}
export const krat = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
export const zpet = (M, v) => [0, 1, 2].map((i) => M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]);

// rovníkový a polární poloměr v km, pól (α0, δ0 a změna za století) a rotace W = W0 + w·d ve stupních
export const PLANETY = {
  venus: { rov: 6051.8, pol: 6051.8, pol0: [272.76, 0, 67.16, 0], rot: [160.20, -1.4813688] },
  mars: { rov: 3396.19, pol: 3376.2, pol0: [317.68143, -0.1061, 52.8865, -0.0609], rot: [176.630, 350.89198226] },
  jupiter: { rov: 71492, pol: 66854, pol0: [268.056595, -0.006499, 64.495303, 0.002413], rot: [284.95, 870.536] },
  saturn: { rov: 60268, pol: 54364, pol0: [40.589, -0.036, 83.537, -0.004], rot: [38.90, 810.7939024] },
  moon: { rov: 1737.4, pol: 1737.4, pol0: [269.9949, 0.0031, 66.5392, 0.0130], rot: [38.3213, 13.17635815] },
};

// Měsíc: periodické členy pólu a rotace podle IAU (WGCCRE 2009), shodné s jádrem NAIF pck00011.tpc (BODY301_*, BODY3_NUT_PREC_ANGLES);
// dávají fyzikální libraci, optická vyjde z geometrie.
// Řádek: [E0, změna za den, koeficient α0 (sin), δ0 (cos), W (sin)] ve stupních.
const MESIC_E = [
  [125.045, -0.0529921, -3.8787, 1.5419, 3.5610], [250.089, -0.1059842, -0.1204, 0.0239, 0.1208],
  [260.008, 13.0120009, 0.0700, -0.0278, -0.0642], [176.625, 13.3407154, -0.0172, 0.0068, 0.0158],
  [357.529, 0.9856003, 0, 0, 0.0252], [311.589, 26.4057084, 0.0072, -0.0029, -0.0066],
  [134.963, 13.0649930, 0, 0.0009, -0.0047], [276.617, 0.3287146, 0, 0, -0.0046],
  [34.226, 1.7484877, 0, 0, 0.0028], [15.134, -0.1589763, -0.0052, 0.0008, 0.0052],
  [119.743, 0.0036096, 0, 0, 0.0040], [239.961, 0.1643573, 0, 0, 0.0019],
  [25.053, 12.9590088, 0.0043, -0.0009, -0.0044],
];
/** Pól (α0, δ0) a rotace W Měsíce ve stupních; d dní od J2000 (TDB), T století. */
export function osaMesice(d, T) {
  let a = 269.9949 + 0.0031 * T, de = 66.5392 + 0.0130 * T, W = 38.3213 + 13.17635815 * d - 1.4e-12 * d * d;
  for (const [e0, e1, ka, kd, kw] of MESIC_E) {
    const E = (e0 + e1 * d) * RAD;
    a += ka * Math.sin(E); de += kd * Math.cos(E); W += kw * Math.sin(E);
  }
  return [a, de, W];
}

const jednotkovy = (v) => { const d = Math.hypot(...v); return v.map((x) => x / d); };
const vektor = (a, d) => [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
const skalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vektorovy = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Poziční úhel (°, od severu přes východ) směru b na obloze při pohledu na a; oba vektory v téže soustavě. */
export function pozicniUhel(a, b) {
  const [x, y, z] = jednotkovy(a), al = Math.atan2(y, x), de = Math.asin(z);
  const [x2, y2, z2] = jednotkovy(b), al2 = Math.atan2(y2, x2), de2 = Math.asin(z2);
  return (Math.atan2(Math.cos(de2) * Math.sin(al2 - al), Math.sin(de2) * Math.cos(de) - Math.cos(de2) * Math.sin(de) * Math.cos(al2 - al)) / RAD + 360) % 360;
}

/**
 * Údaje o planetě pro pohled zblízka. vPlanety je vektor od pozorovatele, vSlunce geocentrický vektor Slunce,
 * oba v km k rovníku a ekvinokciu data (z efemeridy). Vrací průměr v ″, osvětlení 0–1, fázový úhel,
 * pól (jednotkový vektor k datu), šířku středu kotouče (°, pro Saturn sklon prstenců), centrální poledník
 * (západní délka, °), poziční úhly osy a osvětleného okraje (°).
 */
export function fyzika(planeta, vPlanety, vSlunce, cas) {
  const p = PLANETY[planeta], vzd = Math.hypot(...vPlanety), u = vPlanety.map((x) => x / vzd);
  const d = jd(cas + TT - vzd / SVETLO) - J2000, T = d / 36525;
  const M = precese(cas);
  const [a0, d0, W] = planeta === 'moon' ? osaMesice(d, T) : [p.pol0[0] + p.pol0[1] * T, p.pol0[2] + p.pol0[3] * T, p.rot[0] + p.rot[1] * d];
  const polIcrf = vektor(a0 * RAD, d0 * RAD), pol = krat(M, polIcrf);
  const kZemi = zpet(M, u).map((x) => -x);   // od planety k pozorovateli, ICRF
  const uzel = jednotkovy(vektorovy([0, 0, 1], polIcrf)), kolmo = vektorovy(polIcrf, uzel);
  const delka = ((W - Math.atan2(skalar(kZemi, kolmo), skalar(kZemi, uzel)) / RAD) % 360 + 360) % 360;
  const kSlunci = jednotkovy(vSlunce.map((x, i) => x - vPlanety[i]));
  const fazovy = Math.acos(Math.max(-1, Math.min(1, -skalar(kSlunci, u))));
  return {
    prumer: 2 * Math.asin(p.rov / vzd) / RAD * 3600,
    osvetleni: (1 + Math.cos(fazovy)) / 2,
    fazovyUhel: fazovy / RAD,
    pol,
    sirka: Math.asin(skalar(kZemi, polIcrf)) / RAD,
    delka: planeta === 'venus' ? null : delka,
    osa: pozicniUhel(vPlanety, vPlanety.map((x, i) => x + pol[i] * vzd * 1e-4)),
    okraj: pozicniUhel(vPlanety, vSlunce),
    zplosteni: 1 - p.pol / p.rov,
  };
}
