// Slovní shrnutí noci. Bez DOM.

import { hodiny, mistni } from './cas.js';
import { prunik } from './pruchody.js';
import { PLANETY } from './vecer.js';

const TESNE = 60;   // kraje bližší než minuta jsou tentýž okamžik
const SMERY = ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'];

export const smer = (az) => SMERY[Math.round(az / 45) % 8];
export const stupne = (x) => `${Math.round(x) < 0 ? '−' : ''}${Math.abs(Math.round(x))}°`;
/** Azimut na celé stupně, 360 se píše jako 0. */
export const azimut = (x) => `${Math.round(x) % 360}°`;
export const magnituda = (m) => {
  const s = Math.abs(m).toFixed(1);
  return `${s === '0.0' ? '' : m < 0 ? '−' : '+'}${s.replace('.', ',')} mag`;
};

const AU = 149597870.7;
const cislo = (x, mist) => Math.abs(x).toFixed(mist).replace('.', ',');
/** Hodiny a minuty hvězdného času nebo rektascenze, např. 4h 08m. */
export function hodinovyUhel(h) {
  const m = Math.round(h * 60) % 1440;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}
export const deklinace = (d) => `${cislo(d, 1) === '0,0' ? '' : d < 0 ? '−' : '+'}${cislo(d, 1)}°`;
/** Vzdálenost Slunce v milionech km; v au by se rozdíl přísluní a odsluní skoro ztratil. */
export const vzdalenostSlunce = (km) => `${cislo(km / 1e6, 1)} mil. km`;
/** Vzdálenost v astronomických jednotkách, u Měsíce v tisících kilometrů. */
export const vzdalenost = (km) => (km < 1e6 ? `${Math.round(km / 1000)} tis. km` : `${cislo(km / AU, 2)} au`);

/** „do 4:31“, „od 22:02“, „18:10–23:40“ nebo „celou noc“ vzhledem k rozmezí noci. */
function kdy([a, b], [od, do_], tz) {
  const odZacatku = a - od < TESNE, doKonce = do_ - b < TESNE;
  if (odZacatku && doKonce) return 'celou noc';
  if (odZacatku) return `do ${hodiny(b, tz)}`;
  if (doKonce) return `od ${hodiny(a, tz)}`;
  return `${hodiny(a, tz)}–${hodiny(b, tz)}`;
}

const rozsah = (u) => [u[0][0], u[u.length - 1][1]];
const seznam = (useky, noc, tz) => useky.map((u) => kdy(u, noc, tz)).join(' a ');

function slunce(v, tz) {
  const { podObzorem, noc } = v.slunce;
  const useky = (s) => s.map(([a, b]) => `${hodiny(a, tz)}–${hodiny(b, tz)}`).join(' a ');
  if (!podObzorem.length) return 'Slunce nezapadá.';
  const celyDen = podObzorem[0][0] === v.od && podObzorem[0][1] === v.do;
  const obzor = celyDen ? 'Slunce nevychází.' : `Slunce je pod obzorem ${useky(podObzorem)}.`;
  if (noc.length) return `Tma ${useky(noc)}. ${obzor}`;
  return `Úplná tma nenastane, nejtemněji je v ${hodiny(v.nejhloub.cas, tz)} (Slunce ${(-v.nejhloub.alt).toFixed(1).replace('.', ',')}° pod obzorem). ${obzor}`;
}

function mesic(v, tz) {
  const doba = v.slunce.noc.length ? v.slunce.noc : v.tma;
  if (!doba.length) return null;
  const sviti = prunik(doba, v.mesic.nadObzorem);
  if (!sviti.length) return 'Měsíc neruší, za tmy je pod obzorem.';
  const p = Math.round(v.mesic.osvetleni * 100);
  return `Měsíc svítí ${seznam(sviti, rozsah(doba), tz)}, osvětlení ${p} %, ${v.mesic.dorusta ? 'dorůstá' : 'ubývá'}.`;
}

function planety(v, jmena, tz, mez) {
  if (!v.tma.length) return null;
  const vety = PLANETY.map((k) => [k, prunik(v.telesa[k].viditelna, [[v.od, v.do]])])
    .filter(([, u]) => u.length)
    .sort((a, b) => a[1][0][0] - b[1][0][0] || a[1][0][1] - b[1][0][1])
    .map(([k, u]) => `${jmena[k]} ${seznam(u, rozsah(v.tma), tz)}`);
  return vety.length ? `Planety nad ${mez}°: ${vety.join(', ')}.` : 'Žádná jasná planeta není dost vysoko.';
}

/** Časy a čísla s jednotkou se nesmí zalomit uprostřed. */
const nezalamuj = (s) => s.replace(/ %/g, '\u00a0%').replace(/ (od|do|v) (?=\d)/g, ' $1\u00a0').replace(/(\d)–(?=\d)/g, '$1\u2060–\u2060');

/**
 * Věta o aktivním meteorickém roji: maximum, počet za ideálních podmínek a kdy je radiant za tmy dost vysoko.
 * roj: {nazev, max, zhr, viditelna} (viditelna = úseky, kdy je radiant za tmy nad mezní výškou)
 */
function roj(v, r, tz, mez) {
  const m = mistni(r.max + 30, tz);
  const max = `maximum ${m.den}. ${m.mesic}. v ${hodiny(r.max, tz)}`;
  const pocet = r.zhr ? `, za ideálních podmínek až ${r.zhr} meteorů za hodinu` : '';
  const radiant = !v.tma.length ? '' : r.viditelna.length
    ? ` Radiant je nad ${mez}° ${seznam(r.viditelna, rozsah(v.tma), tz)}.`
    : ` Radiant je za tmy níž než ${mez}°, meteorů bude málo.`;
  return `Meteorický roj ${r.nazev}: ${max}${pocet}.${radiant}`;
}

const KRAJ_OBZORU = -0.83;   // ° středu, kdy je horní okraj na obzoru
const procenta = (x) => `${Math.round(x * 100)}\u00a0%`;
const DRUH_SLUNCE = { partial: 'Částečné', annular: 'Prstencové', total: 'Úplné' };
const DRUH_MESICE = { penumbral: 'Polostínové', partial: 'Částečné', total: 'Úplné' };

/**
 * Věta o zatmění viditelném z místa (z zatmeniNoci): časy, velikost a co z průběhu je pod obzorem.
 * U Slunce vždy i upozornění na filtr, jediné místo mimo nápovědu, kde ho aplikace opakuje.
 */
export function zatmeniVeta(z, tz) {
  const h = (t) => hodiny(t, tz), [zac, max, kon] = z.vysky.map((a) => a > KRAJ_OBZORU);
  if (z.teleso === 'sun') {
    const casti = [zac ? `začátek ${h(z.c1)}` : 'začíná ještě pod obzorem',
      max ? `maximum ${h(z.cas)} (zakryto ${procenta(z.zakryti)} plochy Slunce)` : 'maximum je pod obzorem'];
    if (z.c2 && max) casti.push(`${z.mistniDruh === 'total' ? 'úplné' : 'prstencové'} ${h(z.c2)}–${h(z.c3)}`);
    casti.push(kon ? `konec ${h(z.c4)}` : 'Slunce zapadne ještě v zatmění');
    return `${DRUH_SLUNCE[z.mistniDruh]} zatmění Slunce: ${casti.join(', ')}. Do Slunce se ani při zatmění nedívejte bez certifikovaného slunečního filtru.`;
  }
  const k = z.kontakty, casti = [];
  if (z.druh === 'penumbral') casti.push(`maximum ${h(z.cas)}, Měsíc jen mírně ztmavne u okraje`);
  else {
    casti.push(`do stínu vstoupí ${h(k.u1)}`);
    if (z.druh === 'total') casti.push(`úplné ${h(k.u2)}–${h(k.u3)}`);
    else casti.push(`maximum ${h(z.cas)} (ve stínu ${procenta(Math.min(1, z.velikost))} průměru)`);
    casti.push(`ze stínu vystoupí ${h(k.u4)}`);
  }
  const obzor = !zac && !kon ? ' Měsíc vychází a zapadá během zatmění.' : !zac ? ' Měsíc vychází, když už zatmění běží.' : !kon ? ' Měsíc zapadne, než zatmění skončí.' : '';
  return `${DRUH_MESICE[z.druh]} zatmění Měsíce: ${casti.join(', ')}.${max ? '' : ' Maximum je pod obzorem.'}${obzor}`;
}

/** Věty o noci: tma, Měsíc, planety, aktivní meteorické roje a zatmění viditelná z místa. */
export const shrnuti = (v, jmena, tz, roje = [], mez = 10, zatmeni = []) =>
  [slunce(v, tz), mesic(v, tz), planety(v, jmena, tz, mez), ...roje.map((r) => roj(v, r, tz, mez)), ...zatmeni.map((z) => zatmeniVeta(z, tz))]
    .filter(Boolean).map(nezalamuj);

/** Kolik zbývá do rána nebo do večera: [text, doba, čas]; rozdíl sedí na zobrazené minuty (hodiny se nezaokrouhlují, jevy ano). */
export function zbyva({ tma, zmena }, cas, tz) {
  if (zmena === null) return [tma ? 'Pozorovat se dá celý den.' : 'Dnes se dost nesetmí.', '', ''];
  const min = Math.max(0, Math.round(zmena / 60) - Math.floor(cas / 60)), h = Math.floor(min / 60);
  return [tma ? 'do rána zbývá' : 'do večera zbývá', `${h ? `${h} h ` : ''}${min % 60} min`, hodiny(zmena, tz)];
}

/** Názvy částí dne; druhé slovo se na úzkém displeji vynechá. */
export const CASTI_DNE = {
  den: ['den'], obcansky: ['občanský', 'soumrak'], nauticky: ['nautický', 'soumrak'], astronomicky: ['astronom.', 'soumrak'],
  noc: ['tma'], mesicnoc: ['noc', 's Měsícem'],
};

/** Časy soumraků: [název, večer, ráno], chybějící čas je null. */
export function soumraky(v, tz) {
  const radky = [['západ a východ Slunce', 'podObzorem'], ['občanský soumrak', 'obcansky'],
    ['nautický soumrak', 'nauticky'], ['astronomický soumrak', 'noc']];
  return radky.map(([nazev, k]) => {
    const u = [...v.slunce[k]].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
    return [nazev, u && u[0] > v.od ? hodiny(u[0], tz) : null, u && u[1] < v.do ? hodiny(u[1], tz) : null];
  });
}

/** Den v místním čase, např. 7. 12. 2026. */
export function den(cas, tz) {
  const m = mistni(cas, tz);
  return `${m.den}. ${m.mesic}. ${m.rok}`;
}

const NAZVY_FAZI = { new: 'nov', first_quarter: 'první čtvrť', last_quarter: 'poslední čtvrť' };

/**
 * Stáří Měsíce (dny od novu) v daném čase a nejbližší nov, čtvrti a úplněk od začátku zobrazené noci, podle času: [název, text].
 * Co už data nepokrývají, je pomlčka.
 */
export function udajeMesice(faze, od, cas, tz) {
  const nov = faze.filter((f) => f.phase === 'new' && f.cas <= cas).at(-1);
  // stejné zaokrouhlení na minuty u data i hodin
  const kdyJe = (f) => { const m = mistni(f.cas + 30, tz); return `${m.den}. ${m.mesic}. ${hodiny(f.cas, tz)}`; };
  const dalsi = ['new', 'first_quarter', 'full', 'last_quarter'].map((druh) => ({ druh, f: faze.find((f) => f.phase === druh && f.cas >= od) }))
    .sort((a, b) => (a.f?.cas ?? Infinity) - (b.f?.cas ?? Infinity) || 0);
  return [
    ['stáří', nov ? `${cislo((cas - nov.cas) / 86400, 1)} dne` : '–'],
    ...dalsi.map(({ druh, f }) => [NAZVY_FAZI[druh] ?? (f?.super ? 'superúplněk' : 'úplněk'), f ? kdyJe(f) : '–']),
  ];
}

/** Kdy těleso vyjde nebo zapadne, pro seznam objektů. */
export function obzorText({ nad, zmena }, tz) {
  if (zmena === null) return nad ? 'nezapadá' : 'nevychází';
  return `${nad ? 'zapadá' : 'vychází'} ${hodiny(zmena, tz)}`;
}

/** Doba nad mezní výškou do tabulky. */
export function dobaNad(nad, tz) {
  if (!nad) return 'nevystoupí';
  const [a, b] = nad;
  if (a === null && b === null) return 'stále';
  if (a === null) return `do ${hodiny(b, tz)}`;
  if (b === null) return `od ${hodiny(a, tz)}`;
  return `${hodiny(a, tz)}–${hodiny(b, tz)}`;
}
