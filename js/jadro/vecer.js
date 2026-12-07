// Jedna noc na zvoleném místě: od místního poledne do dalšího poledne. Bez DOM.
// Všechny meze jsou z data/pravidla.json, tady se žádné nezavádějí.

import { RAD, pozorovatel } from './efemerida.js';
import { pruchody, useky, prunik, vrchol } from './pruchody.js';
import { poledne, posunDen } from './cas.js';

export const PLANETY = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'];
export const TELESA = ['sun', 'moon', ...PLANETY];
const NEJKRATSI = 20 * 60;   // astrocal počítá viditelnost po 20 minutách
const DEN = 86400;

/** Rozdíl výšky tělesa a meze; mez může záviset na vzdálenosti. */
export function nadMezi(efem, misto, teleso, mez) {
  return (t) => {
    const p = efem.poloha(misto, teleso, t);
    return p.alt - (typeof mez === 'function' ? mez(p.km) : mez);
  };
}

/** Výška středu Měsíce, při které je jeho horní okraj na obzoru. */
export const obzorMesice = (pravidla) =>
  (km) => -pravidla.moon.refraction - Math.asin(pravidla.moon.radius_km / km) / RAD;

/** Průchod nad mezí, který patří k noci: nejvíc se s ní kryje, jinak je jí nejblíž (při shodě na půl hodiny dřívější). */
function keNoci(seznam, od, do_) {
  let nej = null, skore = -Infinity;
  for (const u of seznam) {
    const s = Math.min(u[1], do_) - Math.max(u[0], od);
    if (s > skore + 1800) { nej = u; skore = s; }
  }
  return nej;
}

/** Nejvyšší poloha v úseku; delší než den (těleso nezapadá) se omezí na den kolem středu noci. */
function kulminace(vyska, [a, b], stred) {
  if (b - a > DEN) { a = stred - DEN / 2; b = stred + DEN / 2; }
  let t = a;
  for (let u = a; u <= b; u += 600) if (vyska(u) > vyska(t)) t = u;
  t = vrchol(vyska, Math.max(a, t - 600), Math.min(b, t + 600));
  return { cas: t, alt: vyska(t) };
}

export function vecer(efem, pravidla, mistoZem, datum) {
  const misto = pozorovatel(mistoZem.lat, mistoZem.lon, mistoZem.elevation_m);
  const od = poledne(datum, mistoZem.tz), do_ = poledne(posunDen(datum, 1), mistoZem.tz);
  const vyska = (k, mez) => nadMezi(efem, misto, k, mez);
  const podMezi = (mez) => { const f = vyska('sun', mez); return useky((t) => -f(t), od, do_); };

  const S = pravidla.sun, P = pravidla.planets;
  const slunce = {
    podObzorem: podMezi(S.rise_set),
    obcansky: podMezi(S.civil),
    nauticky: podMezi(S.nautical),
    noc: podMezi(S.astronomical),
  };
  // nejhlubší poloha Slunce po krocích 5 minut; stačí na celé stupně a minuty v textu
  let nejhloub = { cas: od, alt: 90 };
  for (let t = od; t <= do_; t += 300) {
    const { alt } = efem.poloha(misto, 'sun', t);
    if (alt < nejhloub.alt) nejhloub = { cas: t, alt };
  }

  const stred = nejhloub.cas;
  const mesic = { nadObzorem: useky(vyska('moon', obzorMesice(pravidla)), od, do_), ...efem.mesic(stred) };

  const tma = P.sun_below === S.civil ? slunce.obcansky : podMezi(P.sun_below);
  const obzor = { sun: S.rise_set, moon: obzorMesice(pravidla) };
  const telesa = {};
  for (const k of TELESA) {
    const f = vyska(k, P.min_altitude), a = od - DEN / 2, b = do_ + DEN / 2;
    const nad = useky(f, a, b);
    const kraje = (useku) => {
      const u = keNoci(useku, stred - DEN / 4, stred + DEN / 4);
      // kraj null = začátek nebo konec neleží v prohledaných dvou dnech
      return { u, meze: u && [u[0] === a ? null : u[0], u[1] === b ? null : u[1]] };
    };
    const pruchod = kraje(useky(vyska(k, obzor[k] ?? -pravidla.moon.refraction), a, b));
    const mag = efem.jasnost(k, stred);
    const jasna = mag !== null && (P.always.includes(k) || mag <= P.mag_limit);
    telesa[k] = {
      nadObzorem: pruchod.meze,
      kulminace: pruchod.u && kulminace(vyska(k, 0), pruchod.u, stred),
      nad: kraje(nad).meze,
      viditelna: jasna ? prunik(nad, tma).filter(([p, q]) => q - p >= NEJKRATSI) : [],
    };
  }
  // začátky a konce doby vhodné k pozorování, i následující večer kvůli odpočtu dopoledne
  const zmeny = pruchody(vyska('sun', P.sun_below), od, do_ + DEN).map((p) => ({ cas: p.cas, konec: p.vzhuru }));
  return { datum, od, do: do_, misto, slunce, tma, zmeny, nejhloub, mesic, telesa };
}

/** Dá se v daném čase pozorovat a kdy se to změní (null = nejméně den ne). */
export function pozorovani(v, cas) {
  const dalsi = v.zmeny.find((z) => z.cas > cas);
  return {
    tma: dalsi ? dalsi.konec : v.tma.some(([a, b]) => cas >= a && cas <= b),
    zmena: dalsi?.cas ?? null,
  };
}

