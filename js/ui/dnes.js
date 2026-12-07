// Obrazovka „Dnes večer“: kruhy, pás s posunem času, tabulka těles.

import { ROKY, efemerida, pravidla as nactiPravidla, VYCHOZI_MISTO } from '../data.js';
import { denVecera, hodiny, popisDne, posunDen } from '../jadro/cas.js';
import { vecer, TELESA } from '../jadro/vecer.js';
import { smerNaObloze } from '../jadro/efemerida.js';
import { shrnuti, dobaNad, smer, stupne, azimut, magnituda, hodinovyUhel, deklinace, vzdalenost } from '../jadro/popis.js';
import { cifernik } from '../kresba/cifernik.js';
import { pas } from '../kresba/pas.js';
import { ikona, BARVY } from '../kresba/symboly.js';

const $ = (id) => document.getElementById(id);
const ted = () => Date.now() / 1000;
const PORADI = [...TELESA.slice(1), 'sun'];

const misto = VYCHOZI_MISTO;
let pravidla, efem, noc;
let cas = ted(), zive = true;     // zive = čas běží podle hodin
let vybrane = null;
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
    if (moje === pozadavek) chyba('Data se nepodařilo načíst. Zkontrolujte připojení a zkuste to znovu.');
    return;
  }
  noc = vecer(efem, pravidla, misto, datum);
  cas = Math.max(noc.od, Math.min(noc.do, novyCas));
  chyba('');
  $('dnes').hidden = false;
  kresliNoc();
  kresliCas();
}

function kresliNoc() {
  $('datum').textContent = popisDne(noc.datum);
  $('predchozi').disabled = !ROKY.includes(posunDen(noc.datum, -1).rok);
  $('dalsi').disabled = !ROKY.includes(posunDen(noc.datum, 1).rok);
  $('shrnuti').replaceChildren(...shrnuti(noc, pravidla.names, misto.tz).map((veta) => {
    const p = document.createElement('p');
    p.textContent = veta;
    return p;
  }));
  $('pas-kresba').innerHTML = pas(noc, misto.tz, $('pas').clientWidth);
  $('pas').setAttribute('aria-valuemax', Math.round((noc.do - noc.od) / 60));
  for (const k of TELESA) $(`nad-${k}`).textContent = dobaNad(noc.telesa[k].nad, misto.tz);
}

function kresliCas() {
  const polohy = {};
  for (const k of TELESA) polohy[k] = efem.poloha(noc.misto, k, cas);
  vybrane ??= vychoziTeleso(polohy);

  const h = hodiny(cas, misto.tz);
  $('cas').textContent = h;
  $('ted').disabled = zive;
  $('ukazatel').style.transform = `translateX(${(cas - noc.od) / (noc.do - noc.od) * $('pas').clientWidth}px)`;
  $('pas').setAttribute('aria-valuenow', Math.round((cas - noc.od) / 60));
  $('pas').setAttribute('aria-valuetext', h);

  for (const k of TELESA) {
    $(`alt-${k}`).textContent = stupne(polohy[k].alt);
    $(`az-${k}`).textContent = azimut(polohy[k].az);
    const radek = $(`radek-${k}`);
    radek.classList.toggle('vybrany', k === vybrane);
    radek.querySelector('button').setAttribute('aria-pressed', k === vybrane);
  }

  const p = polohy[vybrane], mag = efem.jasnost(vybrane, cas);
  $('d-nazev').textContent = pravidla.names[vybrane];
  $('d-nazev').style.color = BARVY[vybrane];
  $('d-vyska').textContent = stupne(p.alt);
  $('d-azimut').textContent = `${azimut(p.az)} ${smer(p.az)}`;
  $('hvezdny').textContent = hodinovyUhel(efem.mistniHvezdnyCas(noc.misto, cas));

  const faze = efem.mesic(cas);
  $('cifernik').innerHTML = cifernik({
    polohy, vybrane, sirka: $('cifernik').clientWidth,
    mesic: {
      osvetleni: faze.osvetleni,
      natoceni: smerNaObloze(polohy.moon, polohy.sun),
      popis: `${Math.round(faze.osvetleni * 100)} %`,
    },
    udaje: [
      [`α ${hodinovyUhel(p.ra)}`, `δ ${deklinace(p.dec)}`],
      mag === null ? ['', vzdalenost(p.km)] : [magnituda(mag), vzdalenost(p.km)],
    ],
  });
}

function posunCas(novy) {
  zive = false;
  cas = Math.max(noc.od, Math.min(noc.do, novy));
  kresliCas();
}

function naTed() {
  zive = true;
  const t = ted(), datum = denVecera(t, misto.tz);
  if (noc && stejnyDen(datum, noc.datum)) { cas = t; kresliCas(); } else nastavDen(datum, t);
}

function jinyDen(o) {
  if (!noc) return;
  const datum = posunDen(noc.datum, o);
  zive = false;
  nastavDen(datum, cas + o * 86400);
}

function vyber(k) {
  vybrane = k;
  kresliCas();
}

function tabulka() {
  $('mez').textContent = `nad ${pravidla.planets.min_altitude}°`;
  $('telesa').innerHTML = PORADI.map((k) => `<tr id="radek-${k}" data-teleso="${k}">`
    + `<th scope="row"><button type="button">${ikona(k)}${pravidla.names[k]}</button></th>`
    + `<td id="alt-${k}"></td><td id="az-${k}"></td><td id="nad-${k}"></td></tr>`).join('');
  $('symboly').innerHTML = TELESA.map((k) => `<li>${ikona(k)}${pravidla.names[k]}</li>`).join('');
}

function ovladani() {
  for (const id of ['cifernik', 'telesa']) {
    $(id).addEventListener('click', (e) => {
      const k = e.target.closest('[data-teleso]')?.dataset.teleso;
      if (k) vyber(k);
    });
  }
  $('predchozi').addEventListener('click', () => jinyDen(-1));
  $('dalsi').addEventListener('click', () => jinyDen(1));
  $('ted').addEventListener('click', naTed);

  const p = $('pas');
  const podlePrstu = (e) => {
    const r = p.getBoundingClientRect();
    posunCas(noc.od + (e.clientX - r.left) / r.width * (noc.do - noc.od));
  };
  p.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    p.setPointerCapture(e.pointerId);
    podlePrstu(e);
  });
  p.addEventListener('pointermove', (e) => { if (p.hasPointerCapture(e.pointerId)) podlePrstu(e); });
  p.addEventListener('keydown', (e) => {
    const kroky = { ArrowLeft: -300, ArrowDown: -300, ArrowRight: 300, ArrowUp: 300, PageDown: -3600, PageUp: 3600 };
    if (e.key in kroky) posunCas(cas + kroky[e.key]);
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
    requestAnimationFrame(() => { kresliNoc(); kresliCas(); });
  }).observe($('dnes'));
  const tik = () => { if (zive && !document.hidden) naTed(); };
  setInterval(tik, 20000);
  document.addEventListener('visibilitychange', tik);
}

export async function spust() {
  $('misto').textContent = misto.name;
  try {
    pravidla = await nactiPravidla();
  } catch (e) {
    console.error(e);
    chyba('Data se nepodařilo načíst. Zkontrolujte připojení a načtěte stránku znovu.');
    return;
  }
  tabulka();
  ovladani();
  await nastavDen(denVecera(cas, misto.tz), cas);
}
