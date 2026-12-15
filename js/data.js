// Jediné místo, kde web čte soubory s daty.

import { Efemerida } from './jadro/efemerida.js';
import { objekty } from './jadro/objekty.js';
import { kometyZeSouboru } from './jadro/komety.js';
import { satelityZeSouboru } from './jadro/satelity.js';
import { rojeZeSouboru } from './jadro/roje.js';
import { zatmeniZeSouboru } from './jadro/zatmeni.js';
import { obceCr, mestaEvropy, platneMisto } from './jadro/mista.js';

// stejné roky uvádí astrocal v data/objekty.json (years), shodu hlídá test
export const ROKY = [2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];

async function json(jmeno) {
  const o = await fetch(new URL(`../data/${jmeno}`, import.meta.url));
  if (!o.ok) throw new Error(`Soubor ${jmeno} se nepodařilo načíst (${o.status}).`);
  return o.json();
}

const ulozene = new Map();
/** Opakované volání nic nestahuje, po chybě se zkusí znovu. */
function jednou(klic, nacti) {
  if (!ulozene.has(klic)) {
    const p = nacti();
    p.catch(() => ulozene.delete(klic));
    ulozene.set(klic, p);
  }
  return ulozene.get(klic);
}

/** Tabulka poloh pro rok. */
export const efemerida = (rok) => jednou(rok, async () => new Efemerida(await json(`polohy-${rok}.json`)));
/** Letošní a příští rok dopředu, aby je service worker uložil a aplikace fungovala bez připojení i po Novém roce. */
export async function pripravRoky(rok) {
  for (const r of [rok, rok + 1]) if (ROKY.includes(r)) await fetch(new URL(`../data/polohy-${r}.json`, import.meta.url)).catch(() => {});
}
/** Fáze Měsíce (nov, čtvrti, úplněk) za všechny roky, časy v sekundách. */
const jevy = () => jednou('jevy', () => Promise.all(ROKY.map((r) => json(`jevy-${r}.json`))));
export const fazeMesice = () => jednou('faze', async () => (await jevy())
  .flatMap((d) => d.moon_phases).map((f) => ({ ...f, cas: Date.parse(f.time) / 1000 })));
/** Meteorické roje za všechny roky. */
export const meteorickeRoje = () => jednou('roje', async () => rojeZeSouboru(await jevy()));
/** Zatmění Slunce a Měsíce za všechny roky. */
export const zatmeniVsech = () => jednou('zatmeni', async () => zatmeniZeSouboru(await jevy()));
export const pravidla = () => json('pravidla.json');

/** Hvězdy, deep-sky objekty a souhvězdí. */
export const nebeskeObjekty = () => jednou('objekty', async () => objekty(await json('objekty.json')));

/** Hvězdy do 6 mag s maticemi pro roky a čáry souhvězdí, pro pohled Skyview. */
export const hvezdy6 = () => jednou('hvezdy6', () => json('hvezdy-6.json'));
export const caryHvezd = () => jednou('cary', () => json('souhvezdi-cary.json'));
export const hraniceSouhvezdi = () => jednou('hranice', () => json('souhvezdi-hranice.json'));
export const mlecnaDraha = () => jednou('mlecna', () => json('mlecna-draha.json'));
export const deklinaceMrizka = () => jednou('deklinace', () => json('deklinace.json'));
/** Hvězdy 6–7,5 mag (490 kB), až při přiblížení. */
export const hvezdy7 = () => jednou('hvezdy7', () => json('hvezdy-7.json'));

export const ceskeObce = () => jednou('cr', async () => obceCr(await json('mista-cr.json')));

/** Velký soubor (340 kB), načítat až při hledání nebo určení polohy. */
export const evropskaMesta = () => jednou('evropa', async () => {
  const staty = new Intl.DisplayNames('cs', { type: 'region' });
  return mestaEvropy(await json('mista-evropa.json'), (kod) => staty.of(kod));
});

const VYCHOZI_MISTO = {
  name: 'České Budějovice', lat: 48.97891, lon: 14.47779, elevation_m: 387, tz: 'Europe/Prague',
};
const KLIC_MISTA = 'astrocal-misto';

/** Naposledy zvolené místo; zůstává jen v zařízení. */
export function ulozeneMisto() {
  try {
    const m = JSON.parse(localStorage.getItem(KLIC_MISTA));
    if (platneMisto(m)) return m;
  } catch { /* úložiště není dostupné nebo je poškozené */ }
  return VYCHOZI_MISTO;
}

export function ulozMisto({ name, lat, lon, elevation_m, tz }) {
  try {
    localStorage.setItem(KLIC_MISTA, JSON.stringify({ name, lat, lon, elevation_m, tz }));
  } catch { /* místo platí aspoň do zavření stránky */ }
}

const KOMETY = 'https://www.minorplanetcenter.net/iau/Ephemerides/Comets/Soft00Cmt.txt';
const KLIC_KOMET = 'astrocal-komety';

/** Dráhy komet uložené v zařízení: {stazeno (s), drahy}, nebo null. */
export function ulozeneKomety() {
  try {
    const { stazeno, text } = JSON.parse(localStorage.getItem(KLIC_KOMET));
    return { stazeno, drahy: kometyZeSouboru(text) };
  } catch { return null; }
}

/** Spojení s cizím serverem (Minor Planet Center), vždy jen na pokyn uživatele. Posílá se pouze žádost o soubor. */
export async function stahniKomety() {
  const o = await fetch(KOMETY, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache' });
  if (!o.ok) throw new Error(`Minor Planet Center odpověděl ${o.status}`);
  const text = await o.text(), stazeno = Math.floor(Date.now() / 1000), drahy = kometyZeSouboru(text);
  try {
    localStorage.setItem(KLIC_KOMET, JSON.stringify({ stazeno, text }));
  } catch { /* komety platí aspoň do zavření stránky */ }
  return { stazeno, drahy };
}

const SATELITY = ['stations', 'visual'].map((g) => `https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`);
const KLIC_SATELITU = 'astrocal-satelity';
export const SATELITY_ZNOVU = 2 * 3600;   // s; CelesTrak data obnovuje asi po dvou hodinách a častější stahování nechce

/** Dráhy družic uložené v zařízení: {stazeno (s), satelity}, nebo null. */
export function ulozeneSatelity() {
  try {
    const { stazeno, text } = JSON.parse(localStorage.getItem(KLIC_SATELITU));
    return { stazeno, satelity: satelityZeSouboru(text) };
  } catch { return null; }
}

/** Stáhne dráhy vesmírných stanic a jasných družic z CelesTraku, jen na pokyn uživatele; posílá se jen žádost o soubor. */
export async function stahniSatelity() {
  const texty = await Promise.all(SATELITY.map(async (u) => {
    const o = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache' });
    if (!o.ok) throw new Error(`CelesTrak odpověděl ${o.status}`);
    return o.text();
  }));
  const text = texty.join('\n'), stazeno = Math.floor(Date.now() / 1000), satelity = satelityZeSouboru(text);
  if (!satelity.length) throw new Error('CelesTrak neposlal žádné dráhy');
  try {
    localStorage.setItem(KLIC_SATELITU, JSON.stringify({ stazeno, text }));
  } catch { /* dráhy platí aspoň do zavření stránky */ }
  return { stazeno, satelity };
}
