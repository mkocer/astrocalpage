// Okno „Co hledat“: tělesa rozdělená podle toho, jestli jsou právě nad obzorem.

import { naObzoru } from '../jadro/vecer.js';
import { obzorText, smer, stupne } from '../jadro/popis.js';
import { ikona } from '../kresba/symboly.js';

const $ = (id) => document.getElementById(id);

/**
 * stav() vrací {efem, pravidla, misto, cas, tz, vybrane, objekty: [{klic, nazev, teleso}]},
 * zvoleno(klic) se zavolá po výběru.
 */
export function hledac(tlacitko, stav, zvoleno) {
  const okno = $('okno-hledat');

  function vypis() {
    const { efem, pravidla, misto, cas, tz, vybrane, objekty } = stav();
    const radky = objekty.map((o) => ({
      ...o, ...efem.poloha(misto, o.teleso, cas), obzor: naObzoru(efem, pravidla, misto, o.teleso, cas),
    }));
    const html = (o) => `<li><button type="button" data-klic="${o.klic}"${o.klic === vybrane ? ' aria-current="true"' : ''}>${ikona(o.klic)}`
      + `<span class="nazev">${o.nazev}</span><span class="kde">${stupne(o.alt)} ${smer(o.az)}</span><span class="kdy">${obzorText(o.obzor, tz)}</span></button></li>`;
    const nad = radky.filter((o) => o.obzor.nad).sort((a, b) => b.alt - a.alt);
    const pod = radky.filter((o) => !o.obzor.nad).sort((a, b) => (a.obzor.zmena ?? Infinity) - (b.obzor.zmena ?? Infinity));
    for (const [id, seznam] of [['hledat-nad', nad], ['hledat-pod', pod]]) {
      $(id).innerHTML = seznam.map(html).join('');
      $(`${id}-cast`).hidden = !seznam.length;
    }
  }

  tlacitko.addEventListener('click', () => {
    vypis();
    okno.showModal();
    okno.scrollTop = 0;
  });
  $('zavrit-hledat').addEventListener('click', () => okno.close());
  okno.addEventListener('click', (e) => {
    const k = e.target.closest('[data-klic]')?.dataset.klic;
    if (!k) return;
    okno.close();
    zvoleno(k);
  });
}
