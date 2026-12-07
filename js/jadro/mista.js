// Hledání míst v seznamech z astrocalu (data/mista-cr.json, data/mista-evropa.json). Bez DOM.

import { FORMAT, RAD } from './efemerida.js';

// písmena, která se nerozloží na základ a háček či čárku
const ZVLASTNI = { ı: 'i', ø: 'o', ł: 'l', ß: 'ss', æ: 'ae', œ: 'oe', đ: 'd', ð: 'd', ħ: 'h', þ: 'th' };

/** Text bez diakritiky, velikosti písmen a interpunkce. */
export const normalizuj = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[ıøłßæœđðħþ]/g, (z) => ZVLASTNI[z]).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function over(d) {
  if (d.format !== FORMAT) throw new Error(`Neznámý formát míst: ${d.format}`);
}

export function obceCr(d) {
  over(d);
  return d.places.map(([name, okres, lat, lon, elevation_m]) => ({
    name, lat, lon, elevation_m, tz: d.tz, kde: okres < 0 ? 'hlavní město' : `okres ${d.districts[okres]}`,
    hledat: [normalizuj(name)],
  }));
}

/** nazevStatu převádí dvoupísmenný kód na český název. */
export function mestaEvropy(d, nazevStatu) {
  over(d);
  const staty = d.countries.map(nazevStatu);
  return d.places.map(([name, stat, lat, lon, elevation_m, tz, rozliseni, ...dalsi]) => ({
    name, lat, lon, elevation_m, tz: d.tz[tz], kde: rozliseni ? `${rozliseni}, ${staty[stat]}` : staty[stat],
    hledat: [name, ...dalsi].map(normalizuj),
  }));
}

/** 0 celý název, 1 začátek názvu, 2 začátek některého slova, jinak nenalezeno. */
function shoda(nazvy, dotaz) {
  let nej = 3;
  for (const n of nazvy) {
    if (n === dotaz) return 0;
    if (n.startsWith(dotaz)) nej = 1;
    else if (nej > 2 && n.includes(` ${dotaz}`)) nej = 2;
  }
  return nej;
}

/** Nejlepší shody; při stejné shodě platí pořadí seznamů a v nich významnost. */
export function hledej(seznamy, text, nejvys = 20) {
  const dotaz = normalizuj(text);
  if (!dotaz) return [];
  const podle = [[], [], []];
  for (const s of seznamy) for (const m of s) {
    const v = shoda(m.hledat, dotaz);
    if (v < 3) podle[v].push(m);
  }
  const v = podle.flat().slice(0, nejvys);
  // stejný název i okres nebo stát: rozliší je souřadnice
  const popis = (m) => `${m.name}|${m.kde}`, pocet = new Map();
  for (const m of v) pocet.set(popis(m), (pocet.get(popis(m)) ?? 0) + 1);
  return v.map((m) => (pocet.get(popis(m)) > 1 ? { ...m, kde: `${m.kde}, ${souradnice(m)}` } : m));
}

const uhel = (x, kladne, zaporne) => `${Math.abs(x).toFixed(2).replace('.', ',')}° ${x < 0 ? zaporne : kladne}`;
export const souradnice = ({ lat, lon }) => `${uhel(lat, 's. š.', 'j. š.')} ${uhel(lon, 'v. d.', 'z. d.')}`;

/** Nejbližší místo a vzdálenost v km. */
export function nejblizsi(seznamy, lat, lon) {
  let misto = null, nej = Infinity;
  const c = Math.cos(lat * RAD);
  for (const s of seznamy) for (const m of s) {
    const a = Math.sin((m.lat - lat) * RAD / 2) ** 2 + c * Math.cos(m.lat * RAD) * Math.sin((m.lon - lon) * RAD / 2) ** 2;
    if (a < nej) { nej = a; misto = m; }
  }
  return { misto, km: misto ? 2 * 6371 * Math.asin(Math.sqrt(nej)) : Infinity };
}

const BLIZKO = 100;   // km, dokud platí časové pásmo nejbližšího města
const VYSKA_Z = 30;   // km, dokud dává smysl nadmořská výška nejbližšího města

/** Místo ze souřadnic: jméno, pásmo a případně výška podle nejbližšího města, jinak pásmo zařízení. */
export function zeSouradnic(seznamy, { lat, lon, vyska = null }, druh, pasmoZarizeni) {
  const { misto, km } = nejblizsi(seznamy, lat, lon);
  return {
    name: km < VYSKA_Z ? `${misto.name} (${druh})` : souradnice({ lat, lon }),
    lat, lon,
    elevation_m: vyska ?? (km < VYSKA_Z ? misto.elevation_m : 0),
    tz: km < BLIZKO ? misto.tz : pasmoZarizeni,
    pasmoOdhad: km >= BLIZKO,
  };
}

/** Číslo s desetinnou čárkou nebo tečkou v mezích, jinak null. */
export function cislo(text, od, do_) {
  const t = text.trim().replace(',', '.').replace('−', '-').replace(/°$/, '');
  if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return null;
  const x = Number(t);
  return x >= od && x <= do_ ? x : null;
}

const C = '(-?\\d{1,3}(?:\\.\\d+)?)';
// odkazy z map: nejdřív přesný bod, až potom střed výřezu; [vzor, je první délka?]
const ODKAZY = [
  [new RegExp(`!3d${C}!4d${C}`), false],                                       // Google, vybrané místo
  [new RegExp(`[?&](?:coordinate|q|query|destination|daddr)=(?:loc:)?${C},\\s*${C}`), false],   // Apple a Google
  [new RegExp(`[?&]id=${C},\\s*${C}`), true],                                  // Mapy.com, bod podle souřadnic
  [new RegExp(`(?:[?&](?:ll|center)=|@|^geo:)${C},\\s*${C}`), false],
  [new RegExp(`[?&]x=${C}&y=${C}`), true],                                     // Mapy.com, střed výřezu
];
// 48.8545° N, 48,8545° s. š., 48°51'16.2"N i samotné 48.8545
const UHEL = /([+-]?\d{1,3}(?:[.,]\d+)?)\s*(°)?\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*['′’]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*["″”]\s*)?(s\.\s*š|j\.\s*š|v\.\s*d|z\.\s*d|[NSEWJVZ](?![a-zá-ž]))?/gi;

/** Souřadnice z textu nebo odkazu zkopírovaného z mapy, jinak null. */
export function souradniceZTextu(text) {
  let t = text.trim().replace(/−/g, '-');
  try { t = decodeURIComponent(t); } catch { /* procento, které nic nekóduje */ }
  const vysledek = (lat, lon) => (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null);
  if (/^(https?|geo):/i.test(t)) {
    // desetinné čárky: čtyři skupiny číslic za sebou jsou dvě čísla
    t = t.replace(/([=@:]-?\d{1,3}),(\d+),\s*(-?\d{1,3}),(\d+)(?![\d.])/g, '$1.$2,$3.$4');
    for (const [vzor, delkaPrvni] of ODKAZY) {
      const m = vzor.exec(t);
      if (m) return delkaPrvni ? vysledek(Number(m[2]), Number(m[1])) : vysledek(Number(m[1]), Number(m[2]));
    }
    return null;
  }
  const n = (x) => Number((x ?? '0').replace(',', '.'));
  const uhly = [...t.matchAll(UHEL)];
  // dvě čísla s desetinami nebo značkou stupně; PSČ a čísla domů souřadnice nejsou
  if (uhly.length !== 2 || !uhly.every((u) => u[2] || /[.,]/.test(u[1]))) return null;
  // české S, J, V, Z proti anglickým N, S, E, W: samotné S znamená sever, jen když je druhá strana česky
  const strany = uhly.map((u) => (u[5] ?? '').toUpperCase()), cesky = strany.some((x) => /^[JVZ]$/.test(x));
  const zaporna = (x) => (cesky ? /^[JZ]$/ : /^[SW]$|^[JZ]\./).test(x);
  const [lat, lon] = uhly.map((u, i) => {
    const x = Math.abs(n(u[1])) + n(u[3]) / 60 + n(u[4]) / 3600;
    return u[1].startsWith('-') || zaporna(strany[i]) ? -x : x;
  });
  return vysledek(lat, lon);
}

/** Je uložené místo úplné a použitelné? */
export function platneMisto(m) {
  if (!m || typeof m.name !== 'string' || ![m.lat, m.lon, m.elevation_m].every(Number.isFinite)) return false;
  if (Math.abs(m.lat) > 90 || Math.abs(m.lon) > 180) return false;
  try { new Intl.DateTimeFormat('cs', { timeZone: m.tz }); } catch { return false; }
  return typeof m.tz === 'string';
}
