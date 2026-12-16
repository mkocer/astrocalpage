// Velké kolo azimutu (jih nahoře, východ vlevo) a za ním svislý půlkruh výšky (nahoře zenit, vlevo obzor, dole nadir).
// Úhly odpovídají skutečným, takže telefon jde použít jako měřidlo. Vstupem jsou hotové polohy, výstupem text SVG.

import { symbol, BARVY } from './symboly.js';
import { diskMesice } from './mesic.js';

const RAD = Math.PI / 180;
const OKRAJ = 8;
const POPISKY = 20;      // místo vlevo na popisky výšky
const POSUN = 0.65;      // vzdálenost středů kola a půlkruhu v poloměrech
const DOVNITR = 24;      // symbol je uvnitř obvodu
const VYBER = 13;        // poloměr kroužku kolem vybraného tělesa
const ROZESTUP = 21;     // nejmenší vzdálenost středů symbolů
const NEJVETSI = 230;

// úhel na obvodu se měří od vrcholu po směru hodinových ručiček
export const uhelVysky = (p) => p.alt - 90;
export const uhelAzimutu = (p) => p.az - 180;

const bod = (s, r, u) => [s[0] + r * Math.sin(u * RAD), s[1] - r * Math.cos(u * RAD)];
const xy = (b) => `${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
const text = (b, t, trida, kotva = 'middle') =>
  `<text x="${b[0].toFixed(1)}" y="${(b[1] + 5).toFixed(1)}" text-anchor="${kotva}" class="${trida}">${t}</text>`;

/** Rozestoupí úhly tak, aby mezi sousedy bylo aspoň min stupňů; dokola, nebo v mezích [od, do]. */
export function rozmisti(uhly, min, meze = null) {
  const a = uhly.map((u, i) => ({ i, v: meze ? u : ((u % 360) + 360) % 360 })).sort((p, q) => p.v - q.v);
  const n = a.length, dvojic = meze ? n - 1 : n;
  for (let kolo = 0; kolo < 300 && n > 1; kolo++) {
    let posun = 0;
    for (let i = 0; i < dvojic; i++) {
      const p = a[i], q = a[(i + 1) % n];
      const d = min - (q.v + (i + 1 === n ? 360 : 0) - p.v);
      if (d > 0.01) { p.v -= d / 2; q.v += d / 2; posun = d; }
    }
    if (meze) for (const p of a) {
      const v = Math.max(meze[0], Math.min(meze[1], p.v));
      if (Math.abs(v - p.v) > 0.01) posun = 1;
      p.v = v;
    }
    if (!posun) break;
  }
  const v = [];
  for (const p of a) v[p.i] = p.v;
  return v;
}

function dilky(s, r, od, do_) {
  let d = '';
  for (let a = od; a <= do_; a += 5) d += `M${xy(bod(s, r, a))}L${xy(bod(s, r - (a % 30 ? a % 10 ? 3 : 6 : 11), a))}`;
  return `<path d="${d}" class="dilky"/>`;
}

function telesa(s, r, { polohy, vybrane, den, druhy }, uhel, meze) {
  const klice = Object.keys(polohy), uhly = klice.map((k) => uhel(polohy[k]));
  const misto = rozmisti(uhly, 2 * Math.asin(ROZESTUP / 2 / (r - DOVNITR)) / RAD, meze);
  return klice.map((k, i) => {
    const c = bod(s, r - DOVNITR, misto[i]), druh = druhy[k] ?? k;
    return `<g data-teleso="${k}" class="teleso${polohy[k].alt < 0 || (den && k !== 'sun') ? ' tlumene' : ''}">`
      + `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${VYBER}" class="${k === vybrane ? 'vyber' : 'dotyk'}"/>`
      + `<path d="M${xy(bod(s, r + 4, uhly[i]))}L${xy(bod(s, r - 5, uhly[i]))}L${xy(bod(s, r - DOVNITR + 9, misto[i]))}"`
      + ` style="fill:none;stroke:${BARVY[druh]}" stroke-width="2"/>${symbol(druh, c[0], c[1], 0.8)}</g>`;
  }).join('');
}

/** Malý trojúhelník na obvodu mířící ven: kreslí se na úhlu zaklad (od vrcholu po směru hodin) a otočí o uhel;
 * při změně čidel se mění jen otočení. */
function znacka(s, r, uhel, zaklad, druh) {
  if (uhel == null) return '';
  const spicka = bod(s, r + 1, zaklad), l = bod(s, r - 11, zaklad - 3.2 * 90 / r), p = bod(s, r - 11, zaklad + 3.2 * 90 / r);
  return `<path d="M${xy(spicka)}L${xy(l)}L${xy(p)}Z" class="strelka${druh === 'zrcadlo' ? ' obrys' : ''}" data-strelka="${druh}" data-stred="${xy(s)}"`
    + ` transform="rotate(${uhel.toFixed(1)} ${xy(s)})"/>`;
}

/**
 * vpredu: 'azimut' nebo 'vyska', která část leží nahoře celá,
 * polohy: {těleso: {alt, az}}, den: Slunce je nad obzorem a ostatní tělesa se ztlumí,
 * druhy: {klíč: symbol}, když se symbol nejmenuje jako těleso,
 * mesic: {osvetleni, natoceni, popis, obraz?(prumer) → data URL obrázku Měsíce}, udaje: čtyři krátké texty [[vlevo, vlevo], [vpravo, vpravo]],
 * strelka: null (vypnutá) nebo {jih, vodorovna, zrcadlo} z čidel telefonu, chybějící úhel se nekreslí
 */
export function cifernik({ vpredu = 'azimut', polohy, vybrane, den = false, druhy = {}, mesic, udaje, sirka, nejvyse = Infinity, strelka = null }) {
  const r = Math.min(NEJVETSI, Math.max(100, nejvyse / 2 - OKRAJ), Math.floor((sirka - 2 * OKRAJ - POPISKY) / (2 + POSUN)));
  const x0 = (sirka + POPISKY - r * (2 + POSUN)) / 2;
  const v = [x0 + r, r + OKRAJ], a = [v[0] + POSUN * r, v[1]];
  const vyska = 2 * (r + OKRAJ), p = polohy[vybrane];

  // půlkruh výšky
  const pulkruh = `M${v[0]} ${v[1] - r}A${r} ${r} 0 0 0 ${v[0]} ${v[1] + r}Z`, vyskaVpredu = vpredu === 'vyska';
  let h = `<path d="${pulkruh}" class="plocha"/>`
    + `<path d="M${v[0] - r} ${v[1]}A${r} ${r} 0 0 0 ${v[0]} ${v[1] + r}V${v[1]}Z" class="zem"/>`
    + `<path d="M${v[0] - r} ${v[1]}H${v[0]}" class="dilky"/>${dilky(v, r, -180, 0)}<path d="${pulkruh}" class="obvod"/>`
    + `<path d="M${xy(v)}L${xy(bod(v, r, uhelVysky(p)))}" class="paprsek"/><circle cx="${v[0]}" cy="${v[1]}" r="3" class="stred"/>`
    + text([v[0] + 5, v[1] - r + 7], '90°', 'popis', 'start') + text([v[0] - r + 52, v[1]], '0°', 'popis lem-textu');
  for (const u of [30, 60]) for (const z of [1, -1]) {
    h += text(bod(v, r + 7, z * u - 90), `${z < 0 ? '−' : ''}${u}°`, 'popis', 'end');
  }
  // značka skutečné vodorovné: trojúhelník na obvodu vlevo, otočený o výšku vodorovné
  h += znacka(v, r, strelka?.zrcadlo, -90, 'zrcadlo') + znacka(v, r, strelka?.vodorovna, -90, 'vodorovna');
  const castVysky = (obsah) => `<g data-cast="vyska">${obsah}</g>`;
  const telesaVysky = telesa(v, r, { polohy, vybrane, den, druhy }, uhelVysky, [-176, -4]);

  // kolo azimutu
  let o = `<circle cx="${a[0]}" cy="${a[1]}" r="${r}" class="plocha"/>${dilky(a, r, 0, 355)}`
    + `<circle cx="${a[0]}" cy="${a[1]}" r="${r}" class="obvod"/>`
    + `<path d="M${xy(a)}L${xy(bod(a, r, uhelAzimutu(p)))}" class="paprsek"/><circle cx="${a[0]}" cy="${a[1]}" r="3" class="stred"/>`;
  const pismena = r - DOVNITR - 22;
  for (const [u, t] of [[0, 'J'], [90, 'Z'], [180, 'S'], [270, 'V']]) {
    // písmeno na hraně půlkruhu by bylo vidět jen napůl
    if (t !== 'V' || !vyskaVpredu) o += text(bod(a, pismena, u), t, u ? 'strana lem-textu' : `strana jih lem-textu${strelka ? ' zapnuto' : ''}`);
  }
  // klepnutí na J zapne střelku; větší terč než samotné písmeno
  const j = bod(a, pismena, 0);
  o += `<circle cx="${j[0].toFixed(1)}" cy="${j[1].toFixed(1)}" r="18" class="dotyk" data-jih="1"/>`
    + znacka(a, r, strelka?.jih, 0, 'jih');

  // údaje v půlce bez paprsku, Měsíc v druhé půlce na opačné straně než paprsek
  const nahore = p.az >= 90 && p.az < 270, vpravo = p.az >= 180;
  const dx = r * 0.31, dy = r * 0.31, smerTextu = nahore ? 1 : -1;
  udaje.forEach((radky, i) => radky.forEach((t, j) => {
    o += text([a[0] + (i ? 1 : -1) * dx, a[1] + smerTextu * dy + (j - 0.5) * 20], t, 'udaj lem-textu');
  }));
  const m = [a[0] + (vpravo ? -1 : 1) * dx, a[1] - smerTextu * dy], rm = Math.max(16, r * 0.16);
  // obrázek Měsíce s mapou (když je k dispozici), jinak kreslená fáze
  const obraz = mesic.obraz?.(2 * rm), R = rm.toFixed(1);
  const kotouc = obraz
    ? `<g transform="translate(${m[0].toFixed(1)},${(m[1] - 8).toFixed(1)})"><image href="${obraz}" x="-${R}" y="-${R}" width="${(2 * rm).toFixed(1)}" height="${(2 * rm).toFixed(1)}"/><circle r="${R}" class="mesic-okraj"/></g>`
    : diskMesice(m[0], m[1] - 8, rm, mesic.osvetleni, mesic.natoceni);
  o += `<g data-zblizka="moon" class="teleso">${kotouc}`
    + text([m[0], m[1] + rm + 3], mesic.popis, 'popis') + '</g>';

  const kolo = `<g data-cast="azimut">${o}${telesa(a, r, { polohy, vybrane, den, druhy }, uhelAzimutu)}</g>`;
  // přední část má kolem sebe mezeru v barvě pozadí
  const obsah = vyskaVpredu
    ? `${kolo}<path d="${pulkruh}" class="mezera-vysky"/>${castVysky(h + telesaVysky)}`
    : `${castVysky(h)}<circle cx="${a[0]}" cy="${a[1]}" r="${r + 5}" class="mezera"/>${castVysky(telesaVysky)}${kolo}`;
  return `<svg viewBox="0 0 ${sirka} ${vyska}" width="${sirka}" height="${vyska}" role="img"`
    + ` aria-label="Kolo azimutu a půlkruh výšky, stejné údaje jsou v textu nad nimi a v tabulce těles">${obsah}</svg>`;
}
