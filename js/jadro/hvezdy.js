// Katalog hvězd a čáry souhvězdí z astrocalu (data/hvezdy-6.json, data/souhvezdi-cary.json)
// a stereografické promítání oblohy pro pohled Skyview. Bez DOM.

import { FORMAT, RAD } from './efemerida.js';

/** Jednotkový vektor z rektascenze a deklinace ve stupních. */
const vektor = (ra, dec) => {
  const a = ra * RAD, d = dec * RAD;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};

const nasob = (m, [x, y, z]) => [
  m[0][0] * x + m[0][1] * y + m[0][2] * z,
  m[1][0] * x + m[1][1] * y + m[1][2] * z,
  m[2][0] * x + m[2][1] * y + m[2][2] * z,
];

/** Hvězdy seřazené od nejjasnější: mag, bv, Bayerovo označení a vektory v osách ICRS. */
export function katalog(d) {
  if (d.format !== FORMAT) throw new Error(`Neznámý formát hvězd: ${d.format}`);
  const n = d.stars.length, xyz = new Float64Array(3 * n), mag = new Float32Array(n), bayer = new Map();
  d.stars.forEach(([ra, dec, m, , oznaceni], i) => {
    xyz.set(vektor(ra / d.unit, dec / d.unit), 3 * i);
    mag[i] = m / 100;
    if (oznaceni) bayer.set(i, oznaceni);
  });
  return { n, xyz, mag, bayer, matice: d.to_date ?? null };
}

/** Vektory katalogu k rovníku a ekvinokciu data (matice astrocalu pro rok). */
export function naDatum(k, matice) {
  const out = new Float64Array(k.xyz.length);
  for (let i = 0; i < k.n; i++) out.set(nasob(matice, k.xyz.subarray(3 * i, 3 * i + 3)), 3 * i);
  return out;
}

/** Čáry souhvězdí: zkratka → lomené čáry s vrcholy jako vektory ICRS. */
export function caryZeSouboru(d) {
  if (d.format !== FORMAT) throw new Error(`Neznámý formát čar: ${d.format}`);
  return Object.fromEntries(Object.entries(d.lines).map(([zkratka, cary]) =>
    [zkratka, cary.map((c) => c.map(([ra, dec]) => vektor(ra / d.unit, dec / d.unit)))]));
}

/** Čáry k datu, stejnou maticí jako hvězdy. */
export const caryNaDatum = (cary, matice) => Object.fromEntries(Object.entries(cary).map(([k, c]) => [k, c.map((l) => l.map((v) => nasob(matice, v)))]));

/**
 * Převod vektoru k ekvinokciu data do místního obzoru: [východ, sever, nahoru].
 * Stejné vzorce jako Efemerida.poloha, jen bez úhlů, aby šlo rychle promítnout tisíce hvězd.
 */
export function obzorovy(misto, hvezdnyCasH) {
  const l = hvezdnyCasH * 15 * RAD + misto.lon, c = Math.cos(l), s = Math.sin(l);
  const sf = Math.sin(misto.lat), cf = Math.cos(misto.lat);
  return (x, y, z) => {
    const h = x * c + y * s;
    return [y * c - x * s, cf * z - sf * h, cf * h + sf * z];
  };
}

/** Výška a azimut z vektoru obzoru. */
export const vyskaAzimut = ([e, n, u]) => ({ alt: Math.asin(Math.max(-1, Math.min(1, u))) / RAD, az: (Math.atan2(e, n) / RAD + 360) % 360 });

/** Vektor obzoru ze výšky a azimutu (stupně). */
export const zVyskyAzimutu = (alt, az) => [Math.cos(alt * RAD) * Math.sin(az * RAD), Math.cos(alt * RAD) * Math.cos(az * RAD), Math.sin(alt * RAD)];

/**
 * Stereografické promítání se středem ve směru pohledu. Pozorovatel se dívá k azimutu az a výšce alt,
 * vpravo má azimut az + 90°, nahoře zenit (při pohledu do zenitu leží nahoře protilehlá strana obzoru).
 * Celá obloha: alt 90, az 180, tedy jako při pohledu na jih: sever nahoře, východ vlevo, jih dole.
 * pole = úhel přes šířku (stupně), sirka v px. Vrátí funkci vektor obzoru → [x, y] od středu, nebo null za zády.
 */
export function promitani({ alt, az, pole, sirka }) {
  const f = zVyskyAzimutu(alt, az), r = [Math.cos(az * RAD), -Math.sin(az * RAD), 0];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const k = sirka / 2 / (2 * Math.tan(pole / 4 * RAD));
  const p = ([a, b, c]) => {
    const cos = a * f[0] + b * f[1] + c * f[2];
    if (cos < -0.95) return null;
    const q = 2 * k / (1 + cos);
    return [q * (a * r[0] + b * r[1] + c * r[2]), -q * (a * u[0] + b * u[1] + c * u[2])];
  };
  p.meritko = k;
  return p;
}

/** Poloměr tečky hvězdy v px podle rozdílu od mezní magnitudy. */
export const polomerHvezdy = (mag, mez) => Math.min(4.5, 0.6 + 0.55 * Math.max(0, mez - mag));

/** Mezní magnituda podle zorného pole (stupně přes šířku); slabší soubor jen do 7,5. */
export function mezPole(pole) {
  if (pole >= 150) return 4.5;
  if (pole >= 90) return 5.0;
  if (pole >= 60) return 5.5;
  if (pole >= 30) return 6.0;
  if (pole > 15) return 6.5;
  return 7.5;
}
