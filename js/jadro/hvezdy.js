// Katalog hvězd, čáry a hranice souhvězdí, Mléčná dráha a magnetická deklinace z astrocalu (data/hvezdy-6.json,
// data/souhvezdi-cary.json, data/souhvezdi-hranice.json, data/mlecna-draha.json, data/deklinace.json)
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
// Barva hvězdy podle barevného indexu B−V: modrobílá (Rigel), bílá (Vega), žlutavá (Slunce), oranžová (Arcturus),
// oranžovočervená (Antares, Betelgeuze). Odstíny jsou jemné, jak je vidí oko; hranice skupin v B−V.
export const BARVY_HVEZD = ['#a8bdff', '#c2d1ff', '#dde6ff', '#f4f3ff', '#fff3e6', '#ffe4c2', '#ffd09c', '#ffb980', '#ffa36b'];
const MEZE_BV = [-0.2, 0, 0.25, 0.45, 0.75, 1.1, 1.45, 1.7];
const NEZNAMA_BARVA = 2;

/** Skupina barvy (index do BARVY_HVEZD) podle B−V; bez údaje neutrální bílá. */
export function skupinaBarvy(bv) {
  if (bv === null || bv === undefined || !Number.isFinite(bv)) return NEZNAMA_BARVA;
  let i = 0;
  while (i < MEZE_BV.length && bv >= MEZE_BV[i]) i++;
  return i;
}

export function katalog(d) {
  if (d.format !== FORMAT) throw new Error(`Neznámý formát hvězd: ${d.format}`);
  const n = d.stars.length, xyz = new Float64Array(3 * n), mag = new Float32Array(n), bayer = new Map();
  const skupiny = BARVY_HVEZD.map(() => []);
  d.stars.forEach(([ra, dec, m, bv, oznaceni], i) => {
    xyz.set(vektor(ra / d.unit, dec / d.unit), 3 * i);
    mag[i] = m / 100;
    skupiny[skupinaBarvy(bv === null || bv === undefined ? null : bv / 100)].push(i);
    if (oznaceni) bayer.set(i, oznaceni);
  });
  // indexy v každé skupině zůstávají od nejjasnější, kreslení tedy může skončit u mezní jasnosti
  return { n, xyz, mag, bayer, skupiny: skupiny.map((s) => Int32Array.from(s)), matice: d.to_date ?? null };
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

/** Hranice souhvězdí: lomené čáry {c: [zkratka, zkratka], body: vektory ICRS, rd: [ra, dec] ve stupních}. */
export function hraniceZeSouboru(d) {
  if (d.format !== FORMAT) throw new Error(`Neznámý formát hranic: ${d.format}`);
  return d.lines.map(({ c, p }) => {
    const rd = p.map(([ra, dec]) => [ra / d.unit, dec / d.unit]);
    return { c, rd, body: rd.map(([ra, dec]) => vektor(ra, dec)) };
  });
}

/** Hranice k datu, stejnou maticí jako hvězdy. */
export const hraniceNaDatum = (hranice, matice) => hranice.map((h) => ({ c: h.c, body: h.body.map((v) => nasob(matice, v)) }));

// Souhvězdí, ve kterém leží severní pól ICRS (paprsek k pólu ho jinak nepozná).
const POLARNI = 'UMi';
const otoc = (x) => ((x % 360) + 540) % 360 - 180;

/** Kolikrát lomená čára (vrcholy [ra, dec] ve stupních) protne poledník ra severně od dec. */
function protnuti(rd, ra, dec) {
  let n = 0;
  for (let i = 1; i < rd.length; i++) {
    const [ra1, d1] = rd[i - 1], [ra2, d2] = rd[i];
    const a = otoc(ra1 - ra), b = otoc(ra2 - ra);
    if ((a > 0) === (b > 0) || Math.abs(a - b) > 180) continue;
    if (d1 + (d2 - d1) * a / (a - b) > dec) n++;
  }
  return n;
}

/**
 * Souhvězdí, ve kterých bod (ra, dec ve stupních, ICRS) leží. Paprsek od bodu po poledníku k severnímu pólu
 * protne hranici souhvězdí lichý počet krát, když bod leží uvnitř (u souhvězdí s pólem sudý).
 * Pro bod mimo hranici vrátí právě jedno.
 */
export function souhvezdiBodu(hranice, ra, dec) {
  const pruseciky = new Map();
  for (const h of hranice) {
    const n = protnuti(h.rd, ra, dec);
    if (n) for (const z of h.c) pruseciky.set(z, (pruseciky.get(z) ?? 0) + n);
  }
  const vysledek = [...pruseciky].filter(([z, n]) => (n % 2 === 1) !== (z === POLARNI)).map(([z]) => z);
  if (!pruseciky.has(POLARNI)) vysledek.push(POLARNI);
  return vysledek;
}

/** Leží bod (ra, dec ve stupních, ICRS) v souhvězdí se zkratkou? */
export const bodVSouhvezdi = (hranice, zkratka, ra, dec) => souhvezdiBodu(hranice, ra, dec).includes(zkratka);

/**
 * Mléčná dráha: stupně jasu od nejslabšího, každý seznam mnohoúhelníků, mnohoúhelník seznam uzavřených okrajů
 * (vnější i otvory, vyplňuje se evenodd). Okraj má vrcholy jako [ra, dec] ve stupních (rd) a vektory ICRS (body).
 */
export function mlecnaZeSouboru(d) {
  if (d.format !== FORMAT) throw new Error(`Neznámý formát Mléčné dráhy: ${d.format}`);
  return d.levels.map((stupen) => stupen.map((mnohouhelnik) => mnohouhelnik.map((okraj) => {
    const rd = okraj.map(([ra, dec]) => [ra / d.unit, dec / d.unit]);
    if (rd.length && (rd[0][0] !== rd.at(-1)[0] || rd[0][1] !== rd.at(-1)[1])) rd.push(rd[0]);
    return { rd, body: rd.map(([ra, dec]) => vektor(ra, dec)) };
  })));
}

/** Mléčná dráha k datu, stejnou maticí jako hvězdy. */
export const mlecnaNaDatum = (mlecna, matice) => mlecna.map((st) => st.map((m) => m.map((o) => o.body.map((v) => nasob(matice, v)))));

/**
 * Stupeň jasu Mléčné dráhy v bodě (ra, dec ve stupních, ICRS): 0 mimo, jinak počet stupňů, ve kterých bod leží.
 * Žádný mnohoúhelník neobsahuje nebeský pól, takže stačí paprsek po poledníku k severu.
 */
export const stupenMlecneDrahy = (mlecna, ra, dec) =>
  mlecna.filter((st) => st.some((m) => m.reduce((n, o) => n + protnuti(o.rd, ra, dec), 0) % 2 === 1)).length;

/** Magnetická deklinace (stupně, kladná na východ) pro rok a místo ve stupních z mřížky astrocalu; mimo mřížku null. */
export function magnetickaDeklinace(d, rok, lat, lon) {
  const m = d.values[rok];
  if (!m) return null;
  const y = (lat - d.lat[0]) / d.step, x = (lon - d.lon[0]) / d.step;
  if (y < 0 || x < 0 || y > m.length - 1 || x > m[0].length - 1) return null;
  const i = Math.min(Math.floor(y), m.length - 2), j = Math.min(Math.floor(x), m[0].length - 2), u = y - i, v = x - j;
  return ((1 - u) * ((1 - v) * m[i][j] + v * m[i][j + 1]) + u * ((1 - v) * m[i + 1][j] + v * m[i + 1][j + 1])) / d.unit;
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

/** Tmavost oblohy: o kolik magnitud méně je vidět proti tmavému místu. */
// hrubé odhady aplikace bez zdroje měření (v nápovědě označené jako odhad)
export const OBLOHY = { tmave: 0, predmesti: -1, mesto: -1.5 };

/** Svit Měsíce nad obzorem ubere až 1 mag (úplněk), pod obzorem nic. */
export const svitMesice = (alt, osvetleni) => (alt > 0 ? osvetleni : 0);

/** Mezní magnituda mapy: zorné pole, tmavost oblohy a Měsíc; nikdy pod 3, ať zůstanou souhvězdí. */
export const mezOblohy = (pole, obloha = 'tmave', svit = 0) => Math.max(3, mezPole(pole) + (OBLOHY[obloha] ?? 0) - svit);

/** Mezní magnituda podle zorného pole (stupně přes šířku) pod tmavou oblohou; slabší soubor jen do 7,5. */
export function mezPole(pole) {
  if (pole >= 150) return 4.5;
  if (pole >= 90) return 5.0;
  if (pole >= 60) return 5.5;
  if (pole >= 30) return 6.0;
  if (pole > 15) return 6.5;
  return 7.5;
}

/**
 * Obraz kružnice stejné výšky h (obzor = 0) v promítání. Stereografie zobrazí kružnici zase na kružnici,
 * nebo na přímku, když prochází bodem za zády. Vrátí {x, y, r} od středu, {primka: [[x, y], [x, y]]}, nebo null.
 */
export function kruzniceVysky(promitni, h) {
  const body = [];
  for (let az = 0; az < 360; az += 5) {
    const p = promitni(zVyskyAzimutu(h, az));
    if (p && Math.hypot(...p) < 1e5) body.push(p);
  }
  if (body.length < 3) return null;
  const [a, b, c] = [body[0], body[Math.floor(body.length / 3)], body[Math.floor(2 * body.length / 3)]];
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  const n = (p) => p[0] ** 2 + p[1] ** 2;
  if (Math.abs(d) > 1e-9) {
    const x = (n(a) * (b[1] - c[1]) + n(b) * (c[1] - a[1]) + n(c) * (a[1] - b[1])) / d;
    const y = (n(a) * (c[0] - b[0]) + n(b) * (a[0] - c[0]) + n(c) * (b[0] - a[0])) / d;
    const r = Math.hypot(a[0] - x, a[1] - y);
    if (r < 1e6) return { x, y, r };
  }
  return { primka: [body[0], body[body.length - 1]] };
}

/**
 * Kam míří záda telefonu: výška a azimut (stupně) z natočení podle DeviceOrientationEvent.
 * alfa je natočení kolem svislé osy proti směru hodinových ručiček od severu (u absolutního natočení),
 * beta náklon kolem osy x displeje, gama kolem osy y. Matice Rz(alfa)·Rx(beta)·Ry(gama) převádí osy
 * telefonu do os [východ, sever, nahoru]; záda telefonu jsou osa −z.
 */
export function smerTelefonu(alfa, beta, gama) {
  const a = alfa * RAD, b = beta * RAD, g = gama * RAD;
  const ca = Math.cos(a), sa = Math.sin(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
  return vyskaAzimut([-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -cb * cg]);
}

/**
 * Alfa vůči zeměpisnému severu. Safari dává kompasový kurz (po směru hodinových ručiček od magnetického severu),
 * ostatní absolutní alfu od magnetického severu; deklinace (kladná na východ) se přičte ke kurzu.
 */
export const alfaKSeveru = ({ alfa, kurz }, deklinace = 0) => (kurz != null ? 360 - kurz : alfa) - deklinace;

/** Úhly střelek z natočení telefonu (°): jih na kole od vrcholu po směru hodin, nebo výška vodorovné na půlkruhu. */
export function uhlyStrelky(alfaSever, beta, gama) {
  const b = beta * RAD, g = gama * RAD;
  // směr vzhůru v soustavě telefonu (x doprava, y nahoru po displeji, z z displeje ven)
  const nahoru = [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
  if (Math.abs(nahoru[2]) > 0.75) {
    const kurz = ((360 - alfaSever) % 360 + 360) % 360;   // kam míří horní okraj telefonu
    return { jih: ((180 - kurz) % 360 + 360) % 360 };
  }
  if (Math.abs(nahoru[2]) < 0.6) {
    const v = Math.atan2(nahoru[0], nahoru[1]) / RAD;
    // zrcadlo na druhé straně od 0°: kryje-li se s paprskem tělesa, je telefon nakloněný o jeho výšku
    return { vodorovna: v, zrcadlo: -v };
  }
  return {};
}

/**
 * Vyhlazení směru telefonu (jednotkové vektory): malé změny, jako je chvění ruky a šum kompasu (do 1°),
 * se skoro neprojeví, velké otočení se dožene rychle. Vrátí nový jednotkový vektor.
 */
export function vyhladSmer(v, n) {
  if (!v) return n;
  const d = Math.acos(Math.max(-1, Math.min(1, v[0] * n[0] + v[1] * n[1] + v[2] * n[2]))) / RAD;
  const k = Math.max(0.03, Math.min(0.5, (d - 0.8) / 5));
  const w = v.map((x, i) => x + k * (n[i] - x)), delka = Math.hypot(...w);
  return w.map((x) => x / delka);
}
