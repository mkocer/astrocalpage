// Zatmění z jevy-ROK.json a místní průběh zatmění Slunce z poloh Slunce a Měsíce. Bez DOM.

import { RAD } from './efemerida.js';

const POLOMER_SLUNCE = 695700;   // km
const POLOMER_MESICE = 1737.4;   // km
const OKNO = 4 * 3600;           // s kolem největšího zatmění na Zemi, kde se hledá místní průběh
const KROK = 120;                // s, hrubý krok hledání

/** Zatmění ze všech let: [{teleso: 'sun'|'moon', druh, cas (s), …}] podle času. */
export function zatmeniZeSouboru(roky) {
  return roky.flatMap((d) => d.eclipses ?? []).map((z) => ({
    teleso: z.body, druh: z.kind, cas: Date.parse(z.time) / 1000,
    velikost: z.body === 'sun' ? z.magnitude : z.umbral_magnitude, polostin: z.penumbral_magnitude ?? null,
    kontakty: Object.fromEntries(Object.entries(z.contacts ?? {}).map(([k, t]) => [k, Date.parse(t) / 1000])),
  })).sort((a, b) => a.cas - b.cas);
}

/** Slunce a Měsíc od pozorovatele v čase: úhlová vzdálenost středů a úhlové poloměry (radiány). */
function kotouce(efem, misto, cas) {
  const l = efem.hvezdnyCas(cas) * 15 * RAD + misto.lon, c = Math.cos(l), s = Math.sin(l);
  const vs = efem.vektor(misto, 'sun', cas, c, s), vm = efem.vektor(misto, 'moon', cas, c, s);
  const ds = Math.hypot(...vs), dm = Math.hypot(...vm);
  const cosd = (vs[0] * vm[0] + vs[1] * vm[1] + vs[2] * vm[2]) / ds / dm;
  // pro malé úhly přesněji přes vektorový součin
  const x = [vs[1] * vm[2] - vs[2] * vm[1], vs[2] * vm[0] - vs[0] * vm[2], vs[0] * vm[1] - vs[1] * vm[0]];
  return { d: Math.atan2(Math.hypot(...x), ds * dm * cosd), rs: Math.asin(POLOMER_SLUNCE / ds), rm: Math.asin(POLOMER_MESICE / dm) };
}

/** Zakrytá část plochy kotouče Slunce (poloměr rs) Měsícem (rm) ve vzdálenosti středů d. */
export function zakryti(d, rs, rm) {
  if (d >= rs + rm) return 0;
  if (d <= Math.abs(rm - rs)) return rm >= rs ? 1 : (rm * rm) / (rs * rs);
  const a = Math.acos((d * d + rs * rs - rm * rm) / (2 * d * rs)), b = Math.acos((d * d + rm * rm - rs * rs) / (2 * d * rm));
  const plocha = rs * rs * a + rm * rm * b - 0.5 * Math.sqrt((-d + rs + rm) * (d + rs - rm) * (d - rs + rm) * (d + rs + rm));
  return plocha / (Math.PI * rs * rs);
}

/** Čas, kdy f změní znaménko mezi a a b (půlení intervalu na sekundu). */
function koren(f, a, b) {
  let fa = f(a);
  for (let i = 0; i < 40 && b - a > 0.5; i++) {
    const m = (a + b) / 2, fm = f(m);
    if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m;
  }
  return (a + b) / 2;
}

/**
 * Místní průběh zatmění Slunce kolem času cas0 (největší zatmění na Zemi), i pod obzorem:
 * {cas, c1, c4, c2?, c3?, velikost (podíl zakrytého průměru), zakryti (plochy), vyska (° Slunce v maximu)}, nebo null.
 */
export function mistniZatmeni(efem, misto, cas0) {
  const presah = (t) => { const k = kotouce(efem, misto, t); return k.rs + k.rm - k.d; };
  // nejmenší vzdálenost středů: hrubě po krocích, pak zlatým řezem
  let nej = cas0 - OKNO, min = Infinity;
  for (let t = cas0 - OKNO; t <= cas0 + OKNO; t += KROK) {
    const d = kotouce(efem, misto, t).d;
    if (d < min) { min = d; nej = t; }
  }
  let a = nej - KROK, b = nej + KROK;
  const g = (Math.sqrt(5) - 1) / 2;
  while (b - a > 0.5) {
    const x1 = b - g * (b - a), x2 = a + g * (b - a);
    if (kotouce(efem, misto, x1).d < kotouce(efem, misto, x2).d) b = x2; else a = x1;
  }
  const cas = (a + b) / 2, k = kotouce(efem, misto, cas);
  if (k.d >= k.rs + k.rm) return null;   // polostín Měsíce sem nedosáhne
  let c1 = cas, c4 = cas;
  while (presah(c1) > 0) c1 -= KROK;
  while (presah(c4) > 0) c4 += KROK;
  const vysledek = {
    cas, c1: koren(presah, c1, c1 + KROK), c4: koren(presah, c4 - KROK, c4),
    velikost: (k.rs + k.rm - k.d) / (2 * k.rs), zakryti: zakryti(k.d, k.rs, k.rm),
    vyska: efem.poloha(misto, 'sun', cas).alt,
  };
  // úplná nebo prstencová fáze: celý kotouč menšího tělesa uvnitř většího
  const uvnitr = (t) => { const q = kotouce(efem, misto, t); return Math.abs(q.rm - q.rs) - q.d; };
  if (uvnitr(cas) > 0) {
    let c2 = cas, c3 = cas;
    while (uvnitr(c2) > 0) c2 -= 10;
    while (uvnitr(c3) > 0) c3 += 10;
    vysledek.c2 = koren(uvnitr, c2, c2 + 10);
    vysledek.c3 = koren(uvnitr, c3 - 10, c3);
  }
  return vysledek;
}

const KRAJ = -0.83;   // ° výšky středu, kdy je horní okraj Slunce nebo Měsíce na obzoru (s lomem světla)
const VIDET_POLOSTIN = 0.7;   // slabší polostínové zatmění okem nepoznáte

/**
 * Zatmění, která jdou z místa vidět mezi od a do_: Slunce s místním průběhem, Měsíc s kontakty.
 * U každého výšky tělesa na začátku, v maximu a na konci (°), aby šlo napsat, co je pod obzorem.
 */
export function zatmeniNoci(efem, misto, od, do_, seznam) {
  const vyska = (k, t) => efem.poloha(misto, k, t).alt;
  const vysledek = [];
  for (const z of seznam) {
    if (z.cas < od - OKNO || z.cas > do_ + OKNO) continue;
    try {
      if (z.teleso === 'sun') {
        const m = mistniZatmeni(efem, misto, z.cas);
        if (!m || m.c4 < od || m.c1 > do_) continue;
        const vysky = [m.c1, m.cas, m.c4].map((t) => vyska('sun', t));
        const pruchod = Array.from({ length: 13 }, (_, i) => vyska('sun', m.c1 + (m.c4 - m.c1) * i / 12));
        if (Math.max(...pruchod) < KRAJ) continue;
        vysledek.push({ ...z, ...m, vysky, mistniDruh: m.c2 ? (z.druh === 'annular' || (z.druh === 'hybrid' && m.velikost < 1) ? 'annular' : 'total') : 'partial' });
      } else {
        const k = z.kontakty, zacatek = k.u1 ?? k.p1, konec = k.u4 ?? k.p4;
        if (z.druh === 'penumbral' && z.polostin < VIDET_POLOSTIN) continue;
        if (konec < od || zacatek > do_) continue;
        const pruchod = Array.from({ length: 13 }, (_, i) => vyska('moon', zacatek + (konec - zacatek) * i / 12));
        if (Math.max(...pruchod) < KRAJ) continue;
        vysledek.push({ ...z, zacatek, konec, vysky: [zacatek, z.cas, konec].map((t) => vyska('moon', t)) });
      }
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;   // zatmění mimo načtený rok
    }
  }
  return vysledek;
}

export { KRAJ };
