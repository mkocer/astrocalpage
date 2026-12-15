// Okno „Co hledat“: Slunce, Měsíc a planety, hvězdy, souhvězdí, deep-sky objekty, komety a družice podle toho, jestli jsou právě nad obzorem.

import { naObzoru } from '../jadro/vecer.js';
import { najdi } from '../jadro/objekty.js';
import { normalizuj } from '../jadro/mista.js';
import { doporucene } from '../jadro/doporuceni.js';
import { obzorText, smer, stupne } from '../jadro/popis.js';
import { ikona } from '../kresba/symboly.js';

const NEJVYS = 80;   // víc výsledků hledání by nikdo nečetl
// začátky hledání, které míří na družici; dokud nejsou stažené dráhy, nabídne se jejich stažení
const DRUZICE = ['iss', 'zarya', 'tiangong', 'tchien', 'css', 'hubble', 'hst', 'stanice', 'druzic', 'satelit'];
const $ = (id) => document.getElementById(id);

/**
 * stav() vrací {efem, pravidla, misto, cas, tz, vybrane, objekty, komety a satelity: text o stažení, nebo null, satelityCerstve},
 * kde objekt má klic, nazev, popis, druh, skupina, hledat, teleso (klíč tabulky nebo pevný bod), případně slaby (řádek se ztlumí)
 * a u družic obzorDruzice {nad, text} místo východu a západu; zvoleno(klic) se zavolá po výběru,
 * stahni() stáhne dráhy komet, stahniSatelity() dráhy družic.
 */
export function hledac(tlacitko, stav, zvoleno, stahni, stahniSatelity) {
  const okno = $('okno-hledat'), pole = $('hledat-text'), skupiny = $('hledat-skupiny');
  let skupina = 'telesa', nyni = null;
  // místo nápisů ikony; název zůstane pro čtečku a jako bublina
  const IKONY = { telesa: 'saturn', hvezdy: 'star', souhvezdi: 'constellation', triedr: 'galaxy', komety: 'comet', roje: 'meteor', satelity: 'satellite' };
  for (const b of skupiny.children) {
    b.setAttribute('aria-label', b.textContent);
    b.title = b.textContent;
    b.innerHTML = ikona(IKONY[b.dataset.skupina]);
  }

  function vypis() {
    const { efem, pravidla, misto, cas, tz, vybrane, objekty } = nyni, text = pole.value.trim();
    const vyber = text ? najdi(objekty, text).slice(0, NEJVYS) : objekty.filter((o) => o.skupina === skupina);   // skupiny celé (triedr 84)
    const radky = vyber.map((o) => ({
      ...o, ...efem.poloha(misto, o.teleso, cas),
      obzor: o.obzorDruzice ? { nad: o.obzorDruzice.nad, zmena: null } : naObzoru(efem, pravidla, misto, o.teleso, cas),
    }))
      // objekty jižní oblohy jen tam, kde vycházejí (z Evropy většinou ne); hledáním je najdete vždy
      .filter((o) => text || !o.jizni || o.obzor.nad || o.obzor.zmena !== null);
    const html = (o) => `<li><button type="button"${o.slaby ? ' class="slaby"' : ''} data-klic="${o.klic}"${o.klic === vybrane ? ' aria-current="true"' : ''}>${ikona(o.druh)}`
      + `<span class="nazev">${o.nazev}</span><span class="kde">${stupne(o.alt)} ${smer(o.az)}</span>`
      + `<span class="popis-objektu">${o.popis}</span><span class="kdy">${o.obzorDruzice?.text ?? obzorText(o.obzor, tz)}</span></button></li>`;
    const presne = (a, b) => Boolean(b.presne) - Boolean(a.presne);
    const komety = !text && skupina === 'komety', druzice = !text && skupina === 'satelity';
    const poradi = komety || (!text && skupina === 'roje');   // komety podle jasnosti, roje aktivní první a podle začátku
    // co dnes nevyjde, patří na konec
    const vychod = (o) => o.obzor.zmena ?? Number.MAX_VALUE;
    // deep-sky: nahoře nejsnazší cíle pro triedr (jen za tmy), ve výpisu nad obzorem se neopakují
    const tipy = !text && skupina === 'triedr'
      ? doporucene(radky.filter((o) => o.obzor.nad), efem.poloha(misto, 'sun', cas), { ...efem.poloha(misto, 'moon', cas), osvetleni: efem.mesic(cas).osvetleni }, nyni.obloha) : [];
    const tip = new Set(tipy.map((o) => o.klic));
    $('hledat-tipy').innerHTML = tipy.map(html).join('');
    $('hledat-tipy-cast').hidden = !tipy.length;
    const nad = radky.filter((o) => o.obzor.nad && !tip.has(o.klic)).sort((a, b) => presne(a, b) || (poradi ? 0 : b.alt - a.alt));
    const pod = radky.filter((o) => !o.obzor.nad).sort((a, b) => presne(a, b) || (poradi ? 0 : vychod(a) - vychod(b)));
    for (const [id, seznam] of [['hledat-nad', nad], ['hledat-pod', pod]]) {
      $(id).innerHTML = seznam.map(html).join('');
      $(`${id}-cast`).hidden = !seznam.length;
    }
    const hledaDruzici = text && !radky.length && !nyni.satelity && DRUZICE.some((d) => normalizuj(text).startsWith(d));
    $('hledat-nic').hidden = radky.length > 0 || komety || druzice || hledaDruzici;
    $('hledat-druzice').hidden = !hledaDruzici;
    $('hledat-na-druzice').hidden = !hledaDruzici;
    $('deep-sky').hidden = Boolean(text) || skupina !== 'triedr';
    $('komety').hidden = !komety;
    $('komety-stav').textContent = nyni.komety ?? '';
    $('komety-uvod').hidden = Boolean(nyni.komety);
    $('komety-stahnout').textContent = nyni.komety ? 'Stáhnout nové dráhy' : 'Stáhnout komety';
    $('satelity').hidden = !druzice;
    $('satelity-stav').textContent = nyni.satelity ?? '';
    $('satelity-uvod').hidden = Boolean(nyni.satelity);
    $('satelity-stahnout').textContent = nyni.satelityCerstve ? 'Dráhy jsou čerstvé' : nyni.satelity ? 'Stáhnout nové dráhy' : 'Stáhnout družice';
    $('satelity-stahnout').disabled = nyni.satelityCerstve;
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
  /** Tlačítko stažení drah: během stahování vypnuté, chyba zůstane vidět. */
  function stahovani(id, text, chybaText, akce) {
    $(`${id}-stahnout`).addEventListener('click', async () => {
      const b = $(`${id}-stahnout`);
      b.disabled = true;
      $(`${id}-stav`).textContent = text;
      let chyba = '';
      try {
        await akce();
        nyni = stav();
      } catch (e) {
        console.error(e);
        chyba = chybaText;
      }
      b.disabled = false;
      vypis();
      if (chyba) $(`${id}-stav`).textContent = chyba;
    });
  }
  stahovani('komety', 'Stahuji dráhy komet…', 'Komety se nepodařilo stáhnout. Zkontrolujte připojení a zkuste to znovu.', stahni);
  stahovani('satelity', 'Stahuji dráhy družic…', 'Družice se nepodařilo stáhnout. Zkontrolujte připojení a zkuste to znovu.', stahniSatelity);
  pole.addEventListener('input', vypis);
  $('hledat-na-druzice').addEventListener('click', () => {
    skupina = 'satelity';
    pole.value = '';
    vypis();
  });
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
