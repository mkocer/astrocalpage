// Okno „Co hledat“: Slunce, Měsíc a planety, hvězdy, souhvězdí, deep-sky objekty a komety podle toho, jestli jsou právě nad obzorem.

import { naObzoru } from '../jadro/vecer.js';
import { najdi } from '../jadro/objekty.js';
import { obzorText, smer, stupne } from '../jadro/popis.js';
import { ikona } from '../kresba/symboly.js';

const NEJVYS = 80;   // delší výpis by nikdo nečetl
const $ = (id) => document.getElementById(id);

/**
 * stav() vrací {efem, pravidla, misto, cas, tz, vybrane, objekty, komety: text o stažení, nebo null}, kde objekt má klic, nazev, popis, druh, skupina,
 * hledat, teleso (klíč tabulky nebo pevný bod) a případně slaby (řádek se ztlumí); zvoleno(klic) se zavolá po výběru,
 * stahni() stáhne dráhy komet.
 */
export function hledac(tlacitko, stav, zvoleno, stahni) {
  const okno = $('okno-hledat'), pole = $('hledat-text'), skupiny = $('hledat-skupiny');
  let skupina = 'planety', nyni = null;

  function vypis() {
    const { efem, pravidla, misto, cas, tz, vybrane, objekty } = nyni, text = pole.value.trim();
    const vyber = (text ? najdi(objekty, text) : objekty.filter((o) => o.skupina === skupina)).slice(0, NEJVYS);
    const radky = vyber.map((o) => ({
      ...o, ...efem.poloha(misto, o.teleso, cas), obzor: naObzoru(efem, pravidla, misto, o.teleso, cas),
    }));
    const html = (o) => `<li><button type="button"${o.slaby ? ' class="slaby"' : ''} data-klic="${o.klic}"${o.klic === vybrane ? ' aria-current="true"' : ''}>${ikona(o.druh)}`
      + `<span class="nazev">${o.nazev}</span><span class="kde">${stupne(o.alt)} ${smer(o.az)}</span>`
      + `<span class="popis-objektu">${o.popis}</span><span class="kdy">${obzorText(o.obzor, tz)}</span></button></li>`;
    const presne = (a, b) => Boolean(b.presne) - Boolean(a.presne);
    const komety = !text && skupina === 'komety';
    // co dnes nevyjde, patří na konec
    const vychod = (o) => o.obzor.zmena ?? Number.MAX_VALUE;
    const nad = radky.filter((o) => o.obzor.nad).sort((a, b) => presne(a, b) || (komety ? 0 : b.alt - a.alt));
    const pod = radky.filter((o) => !o.obzor.nad).sort((a, b) => presne(a, b) || (komety ? 0 : vychod(a) - vychod(b)));
    for (const [id, seznam] of [['hledat-nad', nad], ['hledat-pod', pod]]) {
      $(id).innerHTML = seznam.map(html).join('');
      $(`${id}-cast`).hidden = !seznam.length;
    }
    $('hledat-nic').hidden = radky.length > 0 || komety;
    $('deep-sky').hidden = Boolean(text) || skupina !== 'triedr';
    $('komety').hidden = !komety;
    $('komety-stav').textContent = nyni.komety ?? '';
    $('komety-uvod').hidden = Boolean(nyni.komety);
    $('komety-stahnout').textContent = nyni.komety ? 'Stáhnout nové dráhy' : 'Stáhnout komety';
    for (const b of skupiny.children) b.setAttribute('aria-pressed', !text && b.dataset.skupina === skupina);
  }

  tlacitko.addEventListener('click', () => {
    nyni = stav();
    skupina = nyni.objekty.find((o) => o.klic === nyni.vybrane)?.skupina ?? skupina;
    pole.value = '';
    vypis();
    okno.showModal();
    okno.scrollTop = 0;
  });
  skupiny.addEventListener('click', (e) => {
    const b = e.target.closest('[data-skupina]');
    if (!b) return;
    skupina = b.dataset.skupina;
    pole.value = '';
    vypis();
  });
  $('komety-stahnout').addEventListener('click', async () => {
    const b = $('komety-stahnout');
    b.disabled = true;
    $('komety-stav').textContent = 'Stahuji dráhy komet…';
    let chyba = '';
    try {
      await stahni();
      nyni = stav();
    } catch (e) {
      console.error(e);
      chyba = 'Komety se nepodařilo stáhnout. Zkontrolujte připojení a zkuste to znovu.';
    }
    b.disabled = false;
    vypis();
    if (chyba) $('komety-stav').textContent = chyba;
  });
  pole.addEventListener('input', vypis);
  $('hledat-formular').addEventListener('submit', (e) => {
    e.preventDefault();
    pole.blur();   // schová klávesnici telefonu
  });
  $('zavrit-hledat').addEventListener('click', () => okno.close());
  okno.addEventListener('click', (e) => {
    const k = e.target.closest('[data-klic]')?.dataset.klic;
    if (!k) return;
    okno.close();
    zvoleno(k);
  });
}
