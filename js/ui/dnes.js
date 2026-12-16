// Pohledy Kompas a Noc se společným časem, místem a vybraným tělesem.

import { ROKY, efemerida, pripravRoky, nebeskeObjekty, fazeMesice, meteorickeRoje, zatmeniVsech, ulozeneKomety, stahniKomety, ulozeneSatelity, stahniSatelity, SATELITY_ZNOVU, pravidla as nactiPravidla, ulozeneMisto, ulozMisto } from '../data.js';
import { denVecera, hodiny, mistni, naHodinach, popisDne, posunDen, posunPasma, poledne, doIso, zIso } from '../jadro/cas.js';
import { vecer, castDne, pozorovani, prubeh, naObzoru, TELESA, VZDALENE } from '../jadro/vecer.js';
import { smerNaObloze } from '../jadro/efemerida.js';
import { bod, odstup, velikostText, vSouhvezdi, dvojhvezdaText, rozestupText } from '../jadro/objekty.js';
import { rojeKDatu, rojJakoObjekt } from '../jadro/roje.js';
import { zatmeniNoci } from '../jadro/zatmeni.js';
import { normalizuj } from '../jadro/mista.js';
import { kometa, kometaNoci, hledatKometu, prisluni } from '../jadro/komety.js';
import { telesoDruzice, druziceVCase, prelety, drahaPreletu, hledatDruzici } from '../jadro/satelity.js';
import { CASTI_DNE, obzorText, shrnuti, soumraky, zbyva, dobaNad, udajeMesice, smer, stupne, azimut, magnituda, hodinovyUhel, deklinace, den, vzdalenost, vzdalenostSlunce } from '../jadro/popis.js';
import { cifernik } from '../kresba/cifernik.js';
import { pas } from '../kresba/pas.js';
import { ikona, BARVY, nastavFaziMesice } from '../kresba/symboly.js';
import { vyberMista } from './misto.js';
import { hledac } from './hledac.js';
import { tahPasu } from './tah.js';
import { skyview } from './skyview.js';
import { zblizka, ZBLIZKA, malyMesic } from './zblizka.js';
import { strelka } from './strelka.js';
import { VERZE } from '../../version.js';

const $ = (id) => document.getElementById(id);
const ted = () => Date.now() / 1000;
const VEDLE_SEBE = '(min-width: 60rem)';   // stejně v css/style.css
const PORADI = [...TELESA.slice(1), 'sun'];
// co čekat u slabých planet, které nejsou v tabulce
const SLABE = {
  uranus: 'Okem jen za velmi tmavé oblohy na hranici viditelnosti, v triedru jako nazelenalá hvězdička. Kotouček ukáže až dalekohled se zvětšením asi 100×.',
  neptune: 'Jen triedrem nebo dalekohledem, jako slabá namodralá hvězdička. Hledejte ho podle mapy ve Skyview, mezi hvězdami se posouvá velmi pomalu.',
};

const KOMET_V_SEZNAMU = 20;
const SLABA_KOMETA = 6;   // mag; slabší bude i v triedru sotva vidět, protože se její světlo rozloží do plochy
const STARE_DRAHY = 30;   // dní
// Mimo tato okna se komety a družice neukazují vůbec, raději nic než špatná poloha
const OKNO_KOMET = 90;    // dní od stažení; dál už kometu mohou planety, hlavně Jupiter, odchýlit
const OKNO_DRUZIC = 2;    // dní od epochy dráhy; nízké družice brzdí ovzduší a ISS občas zvedá dráhu
const NOVY_ZACATEK = 2 * 3600 * 1000;   // ms
const DVE_KLEPNUTI = 400;   // ms
const POHLEDY = ['kompas', 'skyview', 'noc'];

let misto = ulozeneMisto();
let pravidla, efem, noc;
let cas = ted(), zive = true;     // zive = čas běží podle hodin
let vybrane = null;
let udajeHtml = '';
let vpredu = 'azimut';            // která část ciferníku leží nahoře
let strelky = null;               // střelky podle čidel telefonu (strelka.js)
let objekty = [];                 // hvězdy, deep-sky objekty a souhvězdí
let objekt = null, objektNoc;     // ten, který je na ciferníku navíc, a jeho průběh noci
let telesoObjektu = null;         // totéž pro výpočet polohy
const KLIC_SLUNCE = 'astrocal-slunce-varovani';
const BLIZKO_SLUNCE = 15;         // °, cíl tak blízko Slunce vyvolá varování
let faze = null;                  // fáze Měsíce: novy, čtvrti, úplňky
let roje = [];                    // všechny meteorické roje
let zatmeni = [];                 // všechna zatmění Slunce a Měsíce
let rojeNoci = [];                // radianty rojů jako objekty: aktivní této noci, ostatní s příští aktivitou
let komety = null;                // {stazeno, drahy} po stažení z Minor Planet Center
let satelity = null;              // {stazeno, satelity} po stažení z CelesTraku
let drahaDruzice = null;          // body přeletu vybrané družice pro Skyview: {od, body}
let casovac = null;               // obnova poloh družic každou sekundu
let tah, posunPasu = 0;           // posun pásu při tahu přes konec dne, v délkách pásu
let obloha;                       // plátno pohledu Skyview
const vedlejsi = new Map();       // noci připravené pro tah: datum → {misto, efem, noc}
let pozadavek = 0;                // aby pomalejší načtení nepřepsalo novější volbu

const stejnyDen = (a, b) => a.rok === b.rok && a.mesic === b.mesic && a.den === b.den;

function chyba(text) {
  $('hlaseni').textContent = text;
  $('hlaseni').hidden = !text;
}

/** Nejvýš stojící viditelná planeta, jinak Měsíc. */
function vychoziTeleso(polohy) {
  const nad = TELESA.slice(2).filter((k) => polohy[k].alt >= pravidla.planets.min_altitude && noc.telesa[k].viditelna.length);
  return nad.sort((a, b) => polohy[b].alt - polohy[a].alt)[0] ?? 'moon';
}

const nenacteno = (rok) => `Data pro rok ${rok} se nepodařilo načíst. Zkontrolujte připojení a zkuste to znovu.`;

async function nastavDen(datum, novyCas) {
  if (!ROKY.includes(datum.rok)) {
    chyba(`Data jsou připravená jen pro roky ${ROKY[0]} až ${ROKY[ROKY.length - 1]}.`);
    return;
  }
  const moje = ++pozadavek;
  try {
    const e = await efemerida(datum.rok);
    if (moje !== pozadavek) return;
    efem = e;
  } catch (e) {
    console.error(e);
    if (moje !== pozadavek) return;
    chyba(nenacteno(datum.rok));
    if (noc) $('datum-vyber').value = doIso(noc.datum);
    return;
  }
  noc = vecer(efem, pravidla, misto, datum);
  spoctiRoje();
  cas = Math.max(noc.od, Math.min(noc.do, novyCas));
  chyba('');
  $('dnes').hidden = false;
  tah.urovnej();
  kresliNoc();
  kresliCas();
}

const nazev = (k) => pravidla.names[k] ?? objekt.nazev;
const barva = (k) => BARVY[k] ?? BARVY[objekt.druh];

const kometyPlati = (t = cas) => Boolean(komety) && Math.abs(t - komety.stazeno) <= OKNO_KOMET * 86400;
const druzicePlati = (d, t = cas) => Math.abs(t - d.epocha) <= OKNO_DRUZIC * 86400;
/** Datum a čas, ke kterému dráhy platí (epocha ISS, jinak nejnovější); od něj se počítá okno platnosti. */
function datumDrah() {
  const e = (satelity.satelity.find((d) => d.cislo === 25544) ?? satelity.satelity.reduce((a, b) => (b.epocha > a.epocha ? b : a))).epocha;
  return `${den(e, misto.tz)} v ${hodiny(e, misto.tz)}`;
}

/** Vybraná kometa nebo družice mimo okno platnosti drah se zruší; vrátí true, když se něco změnilo. */
function platnostVyberu() {
  if (!objekt || (!objekt.draha || kometyPlati()) && (!objekt.druzice || druzicePlati(objekt.druzice))) return false;
  if (vybrane === objekt.klic) vybrane = null;
  objekt = objektNoc = telesoObjektu = drahaDruzice = null;
  return true;
}

const proVypocet = (o) => (o.draha ? kometaNoci(efem, o.draha, noc) : o.druzice ? telesoDruzice(o.druzice) : bod(o, noc.datum.rok));

/** Radianty rojů aktivních této noci. */
function spoctiRoje() {
  rojeNoci = rojeKDatu(roje, noc.od, noc.do).map((r) => ({ ...rojJakoObjekt(r, ROKY), aktivni: r.aktivni }));
}

function spoctiObjekt() {
  telesoObjektu = objekt && proVypocet(objekt);
  objektNoc = objekt && (objekt.druzice ? prubehDruzice(objekt.druzice) : prubeh(efem, pravidla, noc, telesoObjektu));
  drahaDruzice = null;
}

/** Přelety družice za celý den od poledne do poledne; vidět je na Slunci, ve tmě a nad mezní výškou. */
function prubehDruzice(d) {
  const p = prelety(efem, noc.misto, d, noc.od, noc.do, { mezVysky: pravidla.planets.min_altitude, sunPod: pravidla.planets.sun_below })
    .filter((x) => druzicePlati(d, x.od));
  return { prelety: p, viditelna: p.flatMap((x) => x.viditelne), nadObzorem: null, kulminace: null, nad: null };
}

/** Přelet družice, který právě probíhá nebo přijde nejdřív; bez dalšího ten poslední. */
const preletKCasu = () => objektNoc.prelety.find((x) => x.do >= cas) ?? objektNoc.prelety.at(-1) ?? null;

/** Viditelné přelety vesmírných stanic za nastavenou noc do tabulky v pohledu Noc. */
function kresliPrelety() {
  const stanice = satelity?.satelity.filter((d) => d.stanice) ?? [];
  if (!stanice.length) {
    $('prelety').innerHTML = '';
    $('prelety-pozn').textContent = 'Přelety ISS a Tchien-kungu se ukážou, až v Co hledat → Družice stáhnete jejich dráhy.';
    return;
  }
  const meze = { mezVysky: pravidla.planets.min_altitude, sunPod: pravidla.planets.sun_below };
  const h = (t) => hodiny(t, misto.tz);
  const platne = stanice.filter((d) => druzicePlati(d, noc.od) || druzicePlati(d, noc.do));
  if (!platne.length) {
    $('prelety').innerHTML = '';
    $('prelety-pozn').textContent = `Přelety jde spočítat jen ${OKNO_DRUZIC} dny od data drah, ty vaše jsou k ${datumDrah()}; později by časy nemusely sedět. Pro tuto noc stáhněte nové dráhy v Co hledat → Družice, nebo nastavte bližší datum.`;
    return;
  }
  const radky = platne.flatMap((d) => prelety(efem, noc.misto, d, noc.od, noc.do, meze).filter((p) => p.zacatek && druzicePlati(d, p.od)).map((p) => ({ d, p })))
    .sort((a, b) => a.p.zacatek.cas - b.p.zacatek.cas);
  $('prelety').innerHTML = radky.map(({ d, p }) => `<tr data-druzice="druzice ${d.cislo}" data-cas="${p.nejvys.cas}">`
    + `<th scope="row"><button type="button">${ikona('satellite')}<span>${d.nazev}${p.mag !== null ? `<small>${magnituda(p.mag)}</small>` : ''}</span></button></th>`
    + `<td>${h(p.zacatek.cas)} ${smer(p.zacatek.az)}</td><td>${h(p.nejvys.cas)} ${stupne(p.nejvys.alt)}</td>`
    + `<td>${h(p.konec.cas)} ${smer(p.konec.az)}${p.konec.stin ? '<small>do stínu</small>' : ''}</td></tr>`).join('');
  const cela = platne.every((d) => druzicePlati(d, noc.od) && druzicePlati(d, noc.do));
  $('prelety-pozn').textContent = (radky.length ? '' : cela ? 'Tuto noc ISS ani Tchien-kung vidět nebudou. ' : 'V části noci, pro kterou dráhy ještě platí, ISS ani Tchien-kung vidět nebudou. ')
    + (radky.length && !cela ? `Dráhy platí jen ${OKNO_DRUZIC} dny, pozdější přelety tu nejsou. ` : '');
}

/** Družice od stanic a těch nad obzorem; ostatní jdou najít jménem. */
function seznamSatelitu() {
  if (!satelity) return [];
  return satelity.satelity.filter((d) => druzicePlati(d)).map((d) => {
    const nyni = druziceVCase(efem, noc.misto, d, cas), nad = Boolean(nyni && nyni.alt > 0);
    return {
      klic: `druzice ${d.cislo}`, nazev: d.nazev, druh: 'satellite', druzice: d, hledat: hledatDruzici(d),
      skupina: d.stanice || nad ? 'satelity' : 'ostatni', slaby: !nyni?.naSlunci,
      popis: d.stanice ? `vesmírná stanice, ${d.katalog}` : `družice, č. ${d.cislo}`,
      obzorDruzice: { nad, text: !nyni ? 'dráha neplatí' : nyni.naSlunci ? 'na Slunci' : 've stínu Země' },
      get teleso() { return telesoDruzice(d); },
    };
  });
}

function stavSatelitu() {
  if (!satelity) return null;
  if (!satelity.satelity.some((d) => druzicePlati(d))) {
    return `Dráhy k ${datumDrah()} pro nastavený čas neplatí: družice ukazujeme jen ${OKNO_DRUZIC} dny od data drah, později by polohy nemusely sedět. Stáhněte nové dráhy, nebo nastavte bližší datum.`;
  }
  return `Dráhy k ${datumDrah()}, platí ${OKNO_DRUZIC} dny, stažené ${den(satelity.stazeno, misto.tz)}. `
    + 'V seznamu jsou vesmírné stanice a družice nad obzorem, ostatní najdete jménem nebo číslem. Ztlumené jsou ve stínu Země, ty neuvidíte.';
}

/** Polohy družic pro Skyview: jen nad obzorem, vybraná zvlášť jako těleso. */
function druziceProOblohu() {
  if (!satelity) return [];
  const vysledek = [];
  for (const d of satelity.satelity) {
    const klic = `druzice ${d.cislo}`;
    if (klic === vybrane || !druzicePlati(d)) continue;
    const p = druziceVCase(efem, noc.misto, d, cas);
    if (p && p.alt > 0) vysledek.push({ klic, nazev: d.nazev, alt: p.alt, az: p.az, naSlunci: p.naSlunci, mag: p.mag, stanice: d.stanice });
  }
  return vysledek;
}

/** Body přeletu vybrané družice, počítané jen při změně přeletu. */
function drahaVybrane() {
  if (!objekt?.druzice || vybrane !== objekt.klic) return null;
  const p = preletKCasu();
  if (!p) return null;
  if (drahaDruzice?.od !== p.od) drahaDruzice = { od: p.od, body: drahaPreletu(efem, noc.misto, objekt.druzice, p) };
  return drahaDruzice.body;
}

/** Komety od nejjasnější podle odhadu; v seznamu je jich pár, ostatní jdou najít jménem. */
function seznamKomet() {
  if (!kometyPlati()) return [];
  return komety.drahy.map((draha) => ({ draha, mag: kometa(efem, draha, cas).mag }))
    .sort((a, b) => (a.mag ?? 99) - (b.mag ?? 99))
    .map(({ draha, mag }, i) => ({
      klic: `kometa ${draha.nazev}`, nazev: draha.nazev, druh: 'comet', draha, hledat: hledatKometu(draha),
      skupina: i < KOMET_V_SEZNAMU ? 'komety' : 'ostatni',
      slaby: mag === null || mag > SLABA_KOMETA,
      popis: mag === null ? 'jasnost neznámá' : `odhad ${odhadJasnosti(mag)}${mag > SLABA_KOMETA ? ', slabá' : ''}`,
      get teleso() { return kometaNoci(efem, draha, noc); },
    }));
}

/** Odhad bez znaménka plus, komety bývají slabé a v kole je málo místa. */
const odhadJasnosti = (mag) => magnituda(mag).replace('+', '');

function stavKomet() {
  if (!komety) return null;
  if (!kometyPlati()) {
    return `Dráhy stažené ${den(komety.stazeno, misto.tz)} pro nastavené datum neplatí: komety ukazujeme jen ${OKNO_KOMET} dní od stažení, později je mohou odchýlit planety. Stáhněte nové dráhy, nebo nastavte bližší datum.`;
  }
  const dni = Math.floor((ted() - komety.stazeno) / 86400);
  return `Dráhy stažené ${den(komety.stazeno, misto.tz)}${dni > STARE_DRAHY ? `, už jsou ${dni} dní staré a polohy nemusí sedět` : ''}. `
    + `${KOMET_V_SEZNAMU} nejjasnějších podle odhadu, ostatní najdete jménem. Ztlumené jsou slabší než ${SLABA_KOMETA}\u00a0mag nebo s neznámou jasností, ty nejspíš neuvidíte pořádně ani triedrem. Skutečná jasnost se může lišit o několik magnitud.`;
}

function kresliNoc() {
  platnostVyberu();
  spoctiObjekt();
  $('datum').textContent = popisDne(noc.datum);
  $('datum-vyber').value = doIso(noc.datum);
  $('predchozi').disabled = !ROKY.includes(posunDen(noc.datum, -1).rok);
  $('dalsi').disabled = !ROKY.includes(posunDen(noc.datum, 1).rok);
  const radianty = rojeNoci.filter((o) => o.aktivni).map((o) => ({ ...o.roj, viditelna: prubeh(efem, pravidla, noc, bod(o, noc.datum.rok)).viditelna }));
  const zatmeniTu = zatmeniNoci(efem, noc.misto, noc.od, noc.do, zatmeni);
  $('shrnuti').replaceChildren(...shrnuti(noc, pravidla.names, misto.tz, radianty, pravidla.planets.min_altitude, zatmeniTu).map((veta) => {
    const p = document.createElement('p');
    p.textContent = veta;
    return p;
  }));
  kresliPas();
  $('pas').setAttribute('aria-valuemax', Math.round((noc.do - noc.od) / 60));
  $('soumraky').innerHTML = soumraky(noc, misto.tz).map(([nazev, vecerni, ranni]) =>
    `<tr><th scope="row">${nazev}</th><td>${vecerni ?? '–'}</td><td>${ranni ?? '–'}</td></tr>`).join('');
  for (const k of TELESA) {
    const u = casyTelesa(k);
    for (const x of ['vychod', 'vrchol', 'zapad', 'nad']) $(`${x}-${k}`).textContent = u[x];
  }
  kresliPrelety();
}

/** Časy východu, nejvyšší polohy a západu tělesa této noci. */
function casyTelesa(k) {
  const h = (t) => (t ? hodiny(t, misto.tz) : '–');
  if (!noc.telesa[k] && objekt?.druzice) {
    const p = preletKCasu(), v = p?.viditelne ?? [];
    return {
      vychod: p ? h(p.od) : '–', vrchol: p ? `${h(p.vrchol.cas)} ${stupne(p.vrchol.alt)}` : 'nepřelétá', zapad: p ? h(p.do) : '–',
      nad: v.length ? `${h(v[0][0])}–${h(v.at(-1)[1])}` : 'není vidět',
    };
  }
  const { nadObzorem: o, kulminace: n, nad } = noc.telesa[k] ?? objektNoc;
  return {
    vychod: o ? h(o[0]) : '–',
    vrchol: n ? `${h(n.cas)} ${stupne(n.alt)}` : 'nevychází',
    zapad: !o ? '–' : o[0] || o[1] ? h(o[1]) : 'nezapadá',
    nad: dobaNad(nad, misto.tz),
  };
}

/** Údaje vybraného tělesa pod pásem; u Slunce i soumraky, u Měsíce stáří, nov a úplněk. */
function kresliUdaje(polohy) {
  const u = casyTelesa(vybrane), slunce = vybrane === 'sun';
  const druzice = !pravidla.names[vybrane] && objekt?.druzice;
  const polozky = [[druzice ? 'přelet od' : 'východ', u.vychod], ['nejvýš', u.vrchol], [druzice ? 'do' : 'západ', u.zapad]];
  if (!slunce) polozky.push([druzice ? 'vidět' : `nad ${pravidla.planets.min_altitude}°`, u.nad]);
  const radek = (p) => `<dl>${p.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  let o = radek(polozky);
  if (vybrane === 'moon' && faze) o += radek(udajeMesice(faze, noc.od, cas, misto.tz));
  if (slunce) {
    const s = soumraky(noc, misto.tz).slice(1);
    const soumrak = (nazev, i) => `<tr><th scope="row">${nazev}</th>${s.map((x) => `<td>${x[i] ?? '–'}</td>`).join('')}</tr>`;
    o += `<table><thead><tr><th scope="col">soumrak</th>${s.map(([n]) => `<th scope="col">${n.replace(' soumrak', '')}</th>`).join('')}</tr></thead>`
      + `<tbody>${soumrak('večer', 1)}${soumrak('ráno', 2)}</tbody></table>`;
  }
  // zatmění je vzácné, proto až za soumraky (u Slunce) a údaji o fázi (u Měsíce)
  if ((vybrane === 'sun' || vybrane === 'moon') && zatmeni.length) o += radek([['příští zatmění odsud', pristiZatmeni(vybrane)]]);
  if (!pravidla.names[vybrane]) o += popisObjektu(polohy);
  if (SLABE[vybrane]) o += `<p>${SLABE[vybrane]}</p>`;
  if (ZBLIZKA.includes(vybrane) && vybrane !== 'moon') o += `<p><button type="button" class="odkaz" data-zblizka="${vybrane}">Zblízka jako v dalekohledu</button></p>`;
  // beze změny nepřekreslovat, ať tlačítka neztratí fokus a klepnutí
  if (o !== udajeHtml) { udajeHtml = o; $('udaje').innerHTML = o; }
}

/** Příští zatmění Slunce nebo Měsíce viditelné z místa; počítá se na pozadí (může načíst další roky), mezitím „hledám…“. */
const zatmeniOdsud = new Map();
const PRISTI_ROKY = 3;   // dál se nehledá, ať se nestahují všechny roky
function pristiZatmeni(teleso) {
  const klic = `${teleso}|${misto.lat}|${misto.lon}|${noc.od}`;
  if (!zatmeniOdsud.has(klic)) {
    zatmeniOdsud.set(klic, 'hledám…');
    hledejZatmeni(teleso, noc.misto, noc.od, misto.tz).then((text) => {
      zatmeniOdsud.set(klic, text);
      udajeHtml = null;
      kresliCas();
    });
  }
  return zatmeniOdsud.get(klic);
}
async function hledejZatmeni(teleso, mistoNoci, od, tz) {
  const DRUHY = { partial: 'částečné', annular: 'prstencové', total: 'úplné', penumbral: 'polostínové' };
  for (const z of zatmeni.filter((x) => x.teleso === teleso && x.cas >= od && x.cas < od + PRISTI_ROKY * 365.25 * 86400)) {
    const e = await efemerida(new Date(z.cas * 1000).getUTCFullYear()).catch(() => null);
    if (!e) break;
    const [x] = zatmeniNoci(e, mistoNoci, z.cas - 6 * 3600, z.cas + 6 * 3600, [z]);
    if (x) return `${den(x.cas, tz)}, ${DRUHY[x.mistniDruh ?? x.druh]}${x.zakryti ? ` (${Math.round(x.zakryti * 100)}\u00a0%)` : ''}`;
  }
  return `do ${PRISTI_ROKY} let žádné`;
}

/** Co je vybraný objekt zač, co čekat v triedru a kde je Měsíc. */
function popisObjektu(polohy) {
  if (objekt.druzice) return popisDruzice(objekt.druzice);
  if (objekt.draha) {
    const k = kometa(efem, objekt.draha, cas), au = (x) => `${x.toFixed(2).replace('.', ',')}\u00a0au`;
    return `<p>Kometa, od Slunce ${au(k.odSlunce)}, přísluní ${den(prisluni(objekt.draha), misto.tz)}. `
      + `Jasnost je jen odhad z dráhy a může se lišit o několik magnitud. Dráha stažená ${den(komety.stazeno, misto.tz)}.</p>`;
  }
  if (objekt.roj) return popisRoje(objekt.roj);
  const prejdi = (o, text, trida) => `<button type="button" class="${trida}" data-klic="${o.klic}">${text}</button>`;
  if (objekt.druh === 'constellation') {
    const clenove = vSouhvezdi(objekty, objekt).map((o) => `<li>${prejdi(o, ikona(o.druh) + o.nazev, 'clen')}</li>`).join('');
    return `<p>Souhvězdí, latinsky ${objekt.oznaceni[0]} (${objekt.oznaceni[1]}). ${objekt.pozn} Výška a směr platí pro jeho střed.</p>`
      + (clenove && `<ul class="clenove" aria-label="Hvězdy a objekty v souhvězdí">${clenove}</ul>`);
  }
  const { druhText, souhvezdi, oznaceni, pozn, druh, tezsi, rozestup, slozky, dalekohled } = objekt, m = polohy.moon;
  const cil = objekty.find((o) => o.druh === 'constellation' && o.nazev === souhvezdi);
  const vety = [`${druhText[0].toUpperCase()}${druhText.slice(1)}, souhvězdí ${cil ? prejdi(cil, souhvezdi, 'odkaz') : souhvezdi}${oznaceni.length ? `, ${oznaceni.join(', ')}` : ''}.`];
  if (pozn) vety.push(pozn);
  // Mizar a Albireo mají dvojici popsanou v poznámce, věta o složkách jen u dvojhvězd
  if (rozestup && druh === 'double_star') vety.push(dvojhvezdaText(rozestup, slozky));
  if (dalekohled) vety.push('Spíš pro dalekohled.');
  else if (tezsi) vety.push('Těžší objekt, chce tmavou oblohu.');
  if (druh !== 'star' && m.alt > 0 && polohy.sun.alt < pravidla.planets.sun_below) {
    vety.push(`Měsíc je ${Math.round(odstup(m, polohy[vybrane]))}° daleko, osvětlení ${Math.round(efem.mesic(cas).osvetleni * 100)}\u00a0%.`);
  }
  return `<p>${vety.join(' ')}</p>`;
}

const denMesic = (t) => { const m = mistni(t, misto.tz); return `${m.den}. ${m.mesic}.`; };
/** „do 20. 12., maximum 14. 12.“ u aktivního roje, „od 14. 4., maximum 22. 4.“ u ostatních. */
const popisRojeVSeznamu = (r, aktivni) => `${aktivni ? `do ${denMesic(r.do - 86400)}` : `od ${denMesic(r.od)}`}, maximum ${denMesic(r.max + 30)}${r.zhr ? `, ZHR ${r.zhr}` : ''}`;

/** Meteorický roj: aktivita, maximum, počet, rychlost a kam se dívat. */
function popisRoje(r) {
  const d = denMesic;
  const vety = [`Meteorický roj, aktivní ${d(r.od)}–${d(r.do - 86400)}, maximum ${d(r.max + 30)} v ${hodiny(r.max, misto.tz)}.`];
  if (r.zhr) vety.push(`Za ideálních podmínek, s radiantem v zenitu a na úplně tmavé obloze, až ${r.zhr} meteorů za hodinu, ve skutečnosti méně.`);
  vety.push(`Meteory létají rychlostí ${r.rychlost} km/s a objevují se po celé obloze, jejich stopy ale míří od radiantu; čím výš radiant je, tím víc jich uvidíte.`);
  if (r.mesic !== null) vety.push(`Měsíc v maximu svítí z ${Math.round(r.mesic * 100)}\u00a0%.`);
  vety.push('Poloha radiantu platí pro maximum, během aktivity se posouvá asi o 1° za den.');
  return `<p>${vety.join(' ')}</p>`;
}

/** Co je družice zač, jestli je teď na Slunci, nejbližší viditelný přelet a stáří dráhy. */
function popisDruzice(d) {
  const t = druziceVCase(efem, noc.misto, d, cas), h = (x) => hodiny(x, misto.tz);
  const vety = [d.stanice ? `Vesmírná stanice, v katalogu ${d.katalog}, číslo ${d.cislo}.` : `Družice nebo část rakety ${d.katalog}, katalogové číslo ${d.cislo}.`];
  if (t) vety.push(t.alt > 0 ? (t.naSlunci ? 'Teď je nad obzorem a svítí na ni Slunce.' : 'Teď je nad obzorem, ale ve stínu Země, takže není vidět.') : 'Teď je pod obzorem.');
  const dalsi = objektNoc.prelety.find((p) => p.viditelne.length && p.viditelne.at(-1)[1] >= cas);
  if (dalsi) {
    const [a, b] = [dalsi.viditelne[0][0], dalsi.viditelne.at(-1)[1]];
    vety.push(`Vidět bude ${h(a)}–${h(b)}, nejvýš ${stupne(dalsi.vrchol.alt)} ${smer(dalsi.vrchol.az)}${dalsi.vychodAz !== null && dalsi.zapadAz !== null ? `, přelétá od ${smer(dalsi.vychodAz)} k ${smer(dalsi.zapadAz)}` : ''}`
      + `${dalsi.mag !== null ? `, jasnost až ${magnituda(dalsi.mag)}` : ''}.`);
  } else vety.push('Do poledne už vidět nebude.');
  vety.push(`Dráha je k ${h(d.epocha)} ${den(d.epocha, misto.tz)} a platí ${OKNO_DRUZIC} dny, pozdější přelety se neukazují.`);
  return `<p>${vety.join(' ')}</p>`;
}

function kresliPas() {
  const sirka = $('pas').clientWidth;   // ve skrytém pohledu je nula
  if (sirka) $('pas-kresba').innerHTML = pas(noc, misto.tz, sirka, objekt && { viditelna: objektNoc.viditelna, druh: objekt.druh });
}

/** Ukazatel času a při tahu přes konec dne i posunutý pás s vedlejším dnem. */
function kresliPosun() {
  const sirka = $('pas').clientWidth, x = (podil) => `translateX(${(podil - posunPasu) * sirka}px)`;
  $('pas-kresba').style.transform = posunPasu ? x(0) : '';
  $('pas-vedle').hidden = !posunPasu;
  $('pas-vedle').style.transform = x(Math.sign(posunPasu));
  $('ukazatel').style.transform = x((cas - noc.od) / (noc.do - noc.od));
}

function kresliCas() {
  const faze = efem.mesic(cas);
  if (nastavFaziMesice(faze.osvetleni, faze.dorusta)) {   // ikona Měsíce podle fáze (tabulka, pás, seznamy)
    const stara = document.querySelector('#radek-moon .ikona');
    if (stara) stara.outerHTML = ikona('moon');
  }
  if (platnostVyberu()) kresliPas();
  const polohy = {};
  for (const k of TELESA) polohy[k] = efem.poloha(noc.misto, k, cas);
  const vzdalene = Object.fromEntries(VZDALENE.map((k) => [k, efem.poloha(noc.misto, k, cas)]));
  if (vzdalene[vybrane]) polohy[vybrane] = vzdalene[vybrane];   // na ciferníku jen vybraná
  if (objekt) polohy[objekt.klic] = efem.poloha(noc.misto, telesoObjektu, cas);
  vybrane ??= vychoziTeleso(polohy);

  const h = naHodinach(cas, misto.tz);
  $('cas').textContent = h;
  $('ted').disabled = zive;
  kresliPosun();
  $('pas').setAttribute('aria-valuenow', Math.round((cas - noc.od) / 60));
  $('pas').setAttribute('aria-valuetext', h);

  for (const k of TELESA) {
    const radek = $(`radek-${k}`);
    radek.classList.toggle('vybrany', k === vybrane);
    radek.querySelector('button').setAttribute('aria-pressed', k === vybrane);
  }

  const p = polohy[vybrane], navic = pravidla.names[vybrane] ? null : objekt;
  const stavDruzice = navic?.druzice && druziceVCase(efem, noc.misto, navic.druzice, cas);
  const mag = !navic ? efem.jasnost(vybrane, cas) : navic.draha ? kometa(efem, navic.draha, cas).mag : navic.druzice ? stavDruzice?.mag ?? null : navic.mag;
  const druhyUdaj = navic?.plocha ? `${navic.plocha} čtv. °` : navic?.druzice ? `${Number.isFinite(p.km) ? Math.round(p.km) : '–'} km` : p.km === null ? velikostText(objekt.velikost) : (vybrane === 'sun' ? vzdalenostSlunce : vzdalenost)(p.km);
  $('d-nazev').textContent = nazev(vybrane);
  for (const c of ['vyska', 'azimut']) $(`dopredu-${c}`).setAttribute('aria-pressed', c === vpredu);
  $('hledat-objekt').classList.toggle('dlouhy', nazev(vybrane).length > 12);
  $('hledat-objekt').style.color = barva(vybrane);
  $('d-vyska').textContent = stupne(p.alt);
  $('d-azimut').textContent = `${azimut(p.az)} ${smer(p.az)}`;
  $('hvezdny').textContent = hodinovyUhel(efem.mistniHvezdnyCas(noc.misto, cas));

  const cast = castDne(noc, cas);
  $('cast-dne').dataset.cast = cast;
  [$('cast-nazev').textContent, $('cast-dodatek').textContent] = [CASTI_DNE[cast][0], CASTI_DNE[cast][1] ?? ''];

  const posun = posunPasma(cas, misto.tz), jine = posun !== -new Date(cas * 1000).getTimezoneOffset();
  $('pasmo').textContent = jine ? `čas místa, ${pasmoText(posun)}` : '';

  [$('zbyva-text').textContent, $('zbyva-doba').textContent, $('zbyva-cas').textContent] = zbyva(pozorovani(noc, cas), cas, misto.tz);
  kresliUdaje(polohy);
  const naObloze = $('skyview').clientWidth ? druziceProOblohu() : [];
  if ($('skyview').clientWidth) {
    obloha.kresli({
      misto: noc.misto, hvezdnyCas: efem.hvezdnyCas(cas), rok: noc.datum.rok, polohy: { ...vzdalene, ...polohy }, vybrane, objekty: [...objekty, ...rojeNoci.filter((o) => o.aktivni || o.klic === vybrane)],
      druhy: objekt ? { [objekt.klic]: objekt.druh } : {}, nazvy: nazev,
      druzice: naObloze, drahaDruzice: drahaVybrane(), cas, osvetleniMesice: faze.osvetleni, jasnost: (k) => efem.jasnost(k, cas),
      podObzorem: polohy[vybrane]?.alt < 0 ? textPodObzorem() : '',
    });
  }
  sledujDruzice(polohy, naObloze);
  if (!$('cifernik').clientWidth) return;
  $('cifernik').innerHTML = cifernik({
    vpredu, polohy, vybrane, druhy: objekt ? { [objekt.klic]: objekt.druh } : {}, den: polohy.sun.alt > pravidla.sun.rise_set, sirka: $('cifernik').clientWidth, nejvyse: innerHeight - 60,
    strelka: strelky?.uhly() ?? null,
    mesic: {
      osvetleni: faze.osvetleni,
      natoceni: smerNaObloze(polohy.moon, polohy.sun),
      popis: `${Math.round(faze.osvetleni * 100)} %`,
      obraz: (prumer) => malyMesic({ efem, misto: noc.misto, cas }, prumer, kresliCas),
    },
    udaje: [
      [`α ${hodinovyUhel(p.ra)}`, `δ ${deklinace(p.dec)}`],
      // Slunce a Měsíc jasnost nemají, číslo a jednotka vzdálenosti se vejdou pod sebe
      mag === null ? [druhyUdaj.split(' ')[0], druhyUdaj.split(' ').slice(1).join(' ')] : [navic?.draha ? `≈ ${odhadJasnosti(mag)}` : magnituda(mag), druhyUdaj],
    ],
  });
}

/** Když běží čas podle hodin a vybraná družice je nad obzorem nebo nějaká svítí ve Skyview, překreslit každou sekundu. */
function sledujDruzice(polohy, naObloze) {
  clearTimeout(casovac);
  casovac = null;
  if (!zive || !satelity || document.hidden) return;
  const vybrana = objekt?.druzice && vybrane === objekt.klic && polohy[vybrane].alt > 0;
  if (vybrana || naObloze.some((d) => d.naSlunci)) casovac = setTimeout(() => { if (zive && !document.hidden) naTed(); }, 1000);
}

function pasmoText(min) {
  const m = Math.abs(min);
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(m / 60)}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}`;
}

function posunCas(novy) {
  zive = false;
  cas = Math.max(noc.od, Math.min(noc.do, novy));
  kresliCas();
}

/** Čas z klávesnice, přes konec pásu do vedlejšího dne. */
function posunPresDen(novy) {
  const datum = posunDen(noc.datum, novy > noc.do ? 1 : novy < noc.od ? -1 : 0);
  if (stejnyDen(datum, noc.datum) || !ROKY.includes(datum.rok)) { posunCas(novy); return; }
  zive = false;
  nastavDen(datum, novy);
}

/** Spočítá vedlejší noc dopředu, aby se pás při přechodu nezastavil. */
async function pripravVedlejsi(smer) {
  const datum = posunDen(noc.datum, smer), klic = doIso(datum), m = misto;
  if (!ROKY.includes(datum.rok) || vedlejsi.get(klic)?.misto === m) return;
  try {
    const e = await efemerida(datum.rok);
    ulozVedlejsi({ misto: m, efem: e, noc: vecer(e, pravidla, m, datum) });
  } catch (e) {
    console.error(e);
    chyba(nenacteno(datum.rok));
  }
}

function ulozVedlejsi(v) {
  const klic = doIso(v.noc.datum);
  vedlejsi.delete(klic);
  vedlejsi.set(klic, v);
  if (vedlejsi.size > 4) vedlejsi.delete(vedlejsi.keys().next().value);
}

/** Přejde při tahu na připravenou vedlejší noc, dosavadní zůstane na pásu vedle ní. */
function naVedlejsi(smer) {
  const v = vedlejsi.get(doIso(posunDen(noc.datum, smer)));
  if (v?.misto !== misto) return false;
  pozadavek++;
  ulozVedlejsi({ misto, efem, noc });
  ({ efem, noc } = v);
  $('pas-vedle').replaceChildren(...$('pas-kresba').childNodes);
  chyba('');
  kresliNoc();
  setTimeout(() => pripravVedlejsi(smer), 100);
  return true;
}

function naTed(jineMisto = false) {
  zive = true;
  const t = ted(), datum = denVecera(t, misto.tz);
  if (noc && !jineMisto && stejnyDen(datum, noc.datum)) { cas = t; kresliCas(); } else nastavDen(datum, t);
}

/** Jiný den ve stejnou dobu večera. */
function naDen(datum) {
  if (!noc || !datum || stejnyDen(datum, noc.datum)) return;
  zive = false;
  nastavDen(datum, poledne(datum, misto.tz) + cas - noc.od);
}

function vyberData() {
  const p = $('datum-vyber');
  p.min = `${ROKY[0]}-01-01`;
  p.max = `${ROKY[ROKY.length - 1]}-12-31`;
  // na počítači otevře kalendář jen ikona pole, která tu není vidět; na telefonu se otevře sám
  p.addEventListener('click', () => { try { p.showPicker?.(); } catch { /* už je otevřený */ } });
  p.addEventListener('change', () => {
    const d = zIso(p.value);
    // smazané datum nebo rok bez dat: zůstat, kde jsme
    if (d && ROKY.includes(d.rok)) naDen(d); else if (noc) p.value = doIso(noc.datum);
  });
}

function vyber(k) {
  vybrane = k;
  if (!pravidla.names[k] && objekt?.klic !== k) {
    objekt = objekty.find((o) => o.klic === k) ?? rojeNoci.find((o) => o.klic === k) ?? seznamKomet().find((o) => o.klic === k) ?? seznamSatelitu().find((o) => o.klic === k);
    spoctiObjekt();
    kresliPas();
  }
  kresliCas();
  varujPredSluncem();
}

/** Jednou za čas v zařízení: varování, když uživatel vybere Slunce nebo cíl blízko něj, dokud Slunce svítí. */
function varujPredSluncem() {
  try { if (localStorage.getItem(KLIC_SLUNCE)) return; } catch { /* bez úložiště se ukáže pokaždé */ }
  const slunce = efem.poloha(noc.misto, 'sun', cas);
  if (slunce.alt < pravidla.sun.rise_set) return;
  const teleso = pravidla.names[vybrane] ? vybrane : objekt?.druzice ? null : telesoObjektu;
  if (!teleso || odstup(slunce, efem.poloha(noc.misto, teleso, cas)) > BLIZKO_SLUNCE) return;
  // až po případném otevření pohledu Zblízka, ať je varování navrchu
  setTimeout(() => { if (!$('okno-slunce').open) $('okno-slunce').showModal(); });
}

/** „vychází 21:34“ pro vybraný cíl pod obzorem; výpočet se opakuje nejvýš jednou za minutu. */
let obzorVybraneho = { klic: null, text: '' };
function textPodObzorem() {
  const teleso = pravidla.names[vybrane] ? vybrane : objekt?.druzice ? null : telesoObjektu;
  const klic = `${vybrane}|${Math.floor(cas / 60)}|${misto.name}`;
  if (obzorVybraneho.klic !== klic) {
    const o = teleso && naObzoru(efem, pravidla, noc.misto, teleso, cas);
    obzorVybraneho = { klic, text: o && !o.nad ? obzorText(o, misto.tz) : '' };
  }
  return obzorVybraneho.text;
}

const popisVSeznamu = (o) => (o.druh === 'constellation' ? o.oznaceni : [o.oznaceni[0], o.druh === 'star' ? o.souhvezdi : o.druhText,
  // u deep-sky objektů jasnost a velikost, ať jde poznat, co je pro triedr snadné
  ...(o.skupina === 'triedr' ? [`${o.mag.toFixed(1).replace('.', ',')}\u00a0mag`, velikostText(o.velikost).replace(/ /g, '\u00a0')] : []),
  o.rozestup ? `rozestup\u00a0${rozestupText(o.rozestup)}` : '', o.dalekohled ? 'jen dalekohledem' : o.tezsi ? 'těžší' : '']).filter(Boolean).join(', ');

function nastavMisto(m) {
  misto = m;
  ulozMisto(m);
  $('misto-nazev').textContent = m.name;
  if (zive) naTed(true); else nastavDen(denVecera(cas, m.tz), cas);
}

/** Pohled podle adresy (#noc), aby fungovalo tlačítko Zpět. */
function pohled() {
  const p = POHLEDY.find((x) => location.hash === `#${x}`) ?? POHLEDY[0];
  document.body.dataset.pohled = p;
  for (const a of $('pohledy').children) {
    if (a.hash === `#${p}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
  if (noc) { tah.urovnej(); kresliPas(); kresliCas(); }
}

function tabulka() {
  $('mez').textContent = `nad ${pravidla.planets.min_altitude}°`;
  $('telesa').innerHTML = PORADI.map((k) => `<tr id="radek-${k}" data-teleso="${k}">`
    + `<th scope="row"><button type="button">${ikona(k)}${pravidla.names[k]}</button></th>`
    + `<td id="vychod-${k}"></td><td id="vrchol-${k}"></td><td id="zapad-${k}"></td><td id="nad-${k}" class="siroke"></td></tr>`).join('');
  $('symboly').innerHTML = TELESA.map((k) => `<li>${ikona(k)}${pravidla.names[k]}</li>`).join('');
}

function ovladani() {
  for (const c of ['vyska', 'azimut']) $(`dopredu-${c}`).addEventListener('click', () => { vpredu = c; kresliCas(); });
  $('udaje').addEventListener('click', (e) => {
    const k = e.target.closest('[data-klic]')?.dataset.klic;
    if (!k) return;
    vyber(k);
    scrollTo(0, 0);
  });
  // jedno klepnutí vybere těleso, dvě rychlá dají půlkruh nebo kolo dopředu;
  // událost dblclick nestačí, kresba se po prvním klepnutí vymění a na iPhonu nemusí přijít
  let minule = null;
  // střelky podle čidel telefonu: při změně se jen otočí hotové trojúhelníky, nový nebo zmizelý překreslí ciferník
  strelky = strelka(() => noc && { lat: noc.misto.lat, lon: noc.misto.lon, rok: noc.datum.rok }, (u) => {
    const znacky = [...$('cifernik').querySelectorAll('[data-strelka]')];
    if (!u || znacky.length !== ['jih', 'vodorovna', 'zrcadlo'].filter((k) => u[k] != null).length
      || znacky.some((z) => u[z.dataset.strelka] == null)) { kresliCas(); return; }
    for (const z of znacky) z.setAttribute('transform', `rotate(${u[z.dataset.strelka].toFixed(1)} ${z.dataset.stred})`);
  });
  $('cifernik').addEventListener('click', (e) => {
    if (e.target.closest('[data-jih]')) { strelky.prepni().then(() => kresliCas()); return; }
    // kotouček Měsíce uvnitř kola otevře Měsíc zblízka
    if (e.target.closest('[data-zblizka]')) { okenko.otevri('moon'); return; }
    const c = e.target.closest('[data-cast]')?.dataset.cast, k = e.target.closest('[data-teleso]')?.dataset.teleso;
    const dvojite = c && minule?.c === c && e.timeStamp - minule.cas < DVE_KLEPNUTI
      && Math.hypot(e.clientX - minule.x, e.clientY - minule.y) < 30;
    minule = dvojite ? null : { c, cas: e.timeStamp, x: e.clientX, y: e.clientY };
    if (dvojite) { vpredu = c; kresliCas(); } else if (k) vyber(k);
  });
  $('prelety').addEventListener('click', (e) => {
    const r = e.target.closest('[data-druzice]');
    if (!r) return;
    vyber(r.dataset.druzice);
    posunCas(Number(r.dataset.cas));
    if (!matchMedia(VEDLE_SEBE).matches) location.hash = '#skyview';
  });
  $('telesa').addEventListener('click', (e) => {
    const k = e.target.closest('[data-teleso]')?.dataset.teleso;
    if (!k) return;
    vyber(k);
    if (!matchMedia(VEDLE_SEBE).matches) location.hash = '#kompas';
  });
  addEventListener('hashchange', pohled);
  const okenko = zblizka(() => ({ efem, pravidla, misto: noc.misto, cas, tz: misto.tz, nazvy: nazev }));
  // Měsíc v kompasu je obrázek, v červeném režimu se musí přebarvit
  new MutationObserver(() => noc && kresliCas()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-rezim'] });
  obloha = skyview($('skyview'), vyber, (k) => { vyber(k); okenko.otevri(k); });
  $('udaje').addEventListener('click', (e) => {
    const k = e.target.closest('[data-zblizka]')?.dataset.zblizka;
    if (k) okenko.otevri(k);
  });
  vyberMista($('misto'), () => misto, nastavMisto);
  hledac($('hledat-objekt'), () => ({
    efem, pravidla, misto: noc.misto, cas, tz: misto.tz, vybrane, obloha: obloha?.obloha() ?? 'tmave',
    objekty: [
      ...[...PORADI, ...VZDALENE].map((k) => ({ klic: k, nazev: pravidla.names[k], popis: '', druh: k, skupina: 'telesa', teleso: k, hledat: [normalizuj(pravidla.names[k])] })),
      ...objekty.map((o) => ({ ...o, popis: popisVSeznamu(o), slaby: o.dalekohled, teleso: bod(o, noc.datum.rok) })),
      ...rojeNoci.map((o) => ({ ...o, popis: popisRojeVSeznamu(o.roj, o.aktivni), slaby: !o.aktivni, teleso: bod(o, noc.datum.rok) })),
      ...seznamKomet(),
      ...seznamSatelitu(),
    ],
    komety: stavKomet(),
    satelity: stavSatelitu(),
    satelityCerstve: Boolean(satelity && ted() - satelity.stazeno < SATELITY_ZNOVU),
  }), (k) => { vyber(k); if ($('skyview').clientWidth && !obloha.celaObloha()) obloha.naVybrane(); }, async () => {
    komety = await stahniKomety();
    // vybraná kometa má hned novou dráhu
    const nova = objekt?.draha && seznamKomet().find((o) => o.klic === objekt.klic);
    if (nova) { objekt = nova; spoctiObjekt(); kresliPas(); kresliCas(); }
  }, async () => {
    satelity = await stahniSatelity();
    // vybraná družice má hned novou dráhu
    const nova = objekt?.druzice && seznamSatelitu().find((o) => o.klic === objekt.klic);
    if (nova) { objekt = nova; spoctiObjekt(); kresliPas(); }
    kresliPrelety();
    kresliCas();
  });
  $('napoveda-otevrit').addEventListener('click', () => $('napoveda').showModal());
  $('okno-slunce').addEventListener('close', () => { try { localStorage.setItem(KLIC_SLUNCE, '1'); } catch { /* příště znovu */ } });
  $('slunce-rozumim').addEventListener('click', () => $('okno-slunce').close());
  $('napoveda-zavrit').addEventListener('click', () => $('napoveda').close());

  $('predchozi').addEventListener('click', () => naDen(noc && posunDen(noc.datum, -1)));
  $('dalsi').addEventListener('click', () => naDen(noc && posunDen(noc.datum, 1)));
  $('ted').addEventListener('click', () => naTed());
  vyberData();

  const p = $('pas');
  tah = tahPasu(p, {
    nastav: (podil, posun) => { posunPasu = posun; posunCas(noc.od + podil * (noc.do - noc.od)); },
    posunuto: (posun) => { posunPasu = posun; kresliPosun(); },
    priprav: pripravVedlejsi,
    vedle: naVedlejsi,
  });
  // jemné nastavení času: pás má na telefonu asi 4 minuty na bod
  $('cas-zpet').addEventListener('click', () => posunPresDen(cas - 600));
  $('cas-dal').addEventListener('click', () => posunPresDen(cas + 600));
  p.addEventListener('keydown', (e) => {
    const kroky = { ArrowLeft: -300, ArrowDown: -300, ArrowRight: 300, ArrowUp: 300, PageDown: -3600, PageUp: 3600 };
    if (e.key in kroky) posunPresDen(cas + kroky[e.key]);
    else if (e.key === 'Home') posunCas(noc.od);
    else if (e.key === 'End') posunCas(noc.do);
    else return;
    e.preventDefault();
  });

  // šířku mění otočení telefonu, velikost okna i posuvník stránky
  let sirka = 0;
  new ResizeObserver(([z]) => {
    const nova = Math.round(z.contentRect.width);
    if (!noc || !nova || nova === sirka) return;
    sirka = nova;
    requestAnimationFrame(() => { tah.urovnej(); kresliNoc(); kresliCas(); });
  }).observe($('dnes'));
  // překreslit s každou novou minutou
  const minuta = () => {
    if (zive && !document.hidden) naTed();
    setTimeout(minuta, 60050 - Date.now() % 60000);
  };
  setTimeout(minuta, 60050 - Date.now() % 60000);
  // aplikace na ploše telefonu zůstává otevřená: po delší době začít zase od teď, ne u včerejšího večera
  let skryta = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) skryta = Date.now();
    else if (zive || (skryta !== null && Date.now() - skryta > NOVY_ZACATEK)) naTed();
  });
}

export async function spust() {
  $('misto-nazev').textContent = misto.name;
  $('verze').textContent = VERZE;
  $('obdobi').textContent = `${ROKY[0]} až ${ROKY[ROKY.length - 1]}`;
  pohled();
  try {
    pravidla = await nactiPravidla();
  } catch (e) {
    console.error(e);
    chyba('Data se nepodařilo načíst. Zkontrolujte připojení a načtěte stránku znovu.');
    return;
  }
  // bez hvězd a objektů aplikace funguje dál, jen s planetami
  objekty = await nebeskeObjekty().catch((e) => { console.error(e); return []; });
  komety = ulozeneKomety();
  satelity = ulozeneSatelity();
  tabulka();
  ovladani();
  await nastavDen(denVecera(cas, misto.tz), cas);
  pripravRoky(new Date().getFullYear());
  // bez fází aplikace funguje dál, jen u Měsíce chybí řádek
  faze = await fazeMesice().catch((e) => { console.error(e); return null; });
  roje = await meteorickeRoje().catch((e) => { console.error(e); return []; });
  zatmeni = await zatmeniVsech().catch((e) => { console.error(e); return []; });
  if (noc) { spoctiRoje(); kresliNoc(); kresliCas(); }
}
