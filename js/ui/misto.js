// Okno pro výběr místa: hledání obce nebo města, poloha ze zařízení, ruční souřadnice.

import { ceskeObce, evropskaMesta } from '../data.js';
import { hledej, zeSouradnic, cislo, souradniceZTextu } from '../jadro/mista.js';

const $ = (id) => document.getElementById(id);
const pasmoZarizeni = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const CHYBY_POLOHY = {
  1: 'Přístup k poloze není povolený. Povolte ho v nastavení prohlížeče, nebo vyhledejte obec.',
  2: 'Polohu se nepodařilo zjistit. Zkuste to venku, nebo vyhledejte obec.',
  3: 'Zjištění polohy trvá příliš dlouho. Zkuste to znovu, nebo vyhledejte obec.',
};

/** Seznamy, které se podařilo načíst; bez sítě stačí i jeden. */
async function seznamy() {
  const v = await Promise.allSettled([ceskeObce(), evropskaMesta()]);
  return { mista: v.filter((x) => x.status === 'fulfilled').map((x) => x.value), uplne: v.every((x) => x.status === 'fulfilled') };
}

/** Adresa, která v telefonu otevře jeho mapu; stránka z ní výběr zpátky nedostane. */
function adresaMapy({ lat, lon }) {
  const bod = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  return /android/i.test(navigator.userAgent) ? `geo:${bod}?z=11` : `https://maps.apple.com/?ll=${bod}&z=11`;
}

/** misto() vrací právě nastavené místo, zvoleno(m) se zavolá po výběru. */
export function vyberMista(tlacitko, misto, zvoleno) {
  const okno = $('okno-mista'), pole = $('hledat'), stav = $('stav-mista');
  let nalezene = [], otevreni = 0, hledani = 0;

  const hotovo = (m) => {
    okno.close();
    zvoleno(m);
  };

  function vypis(v) {
    nalezene = v;
    $('nalezene').replaceChildren(...v.map((m, i) => {
      const li = document.createElement('li'), b = document.createElement('button'), kde = document.createElement('span');
      b.type = 'button';
      b.dataset.i = i;
      kde.textContent = m.kde;
      b.append(m.name, ' ', kde);
      li.append(b);
      return li;
    }));
  }

  async function najdi() {
    const moje = ++hledani, text = pole.value;
    if (text.trim().length < 2) { vypis([]); stav.textContent = ''; return; }
    // české obce se ukážou hned, velký seznam Evropy po načtení
    const cr = await ceskeObce().catch(() => null);
    if (moje !== hledani) return;
    if (cr) vypis(hledej([cr], text));
    const { mista, uplne } = await seznamy();
    if (moje !== hledani) return;
    const v = hledej(mista, text);
    vypis(v);
    stav.textContent = !uplne ? 'Část seznamu míst se nepodařilo načíst, zkontrolujte připojení.'
      : v.length ? '' : 'Takové místo v seznamu není. Zkuste větší obec v okolí nebo souřadnice.';
  }

  async function pouzij(souradnice, druh) {
    const moje = otevreni;
    const { mista } = await seznamy();
    if (moje === otevreni && okno.open) hotovo(zeSouradnic(mista, souradnice, druh, pasmoZarizeni()));
  }

  tlacitko.addEventListener('click', () => {
    otevreni++;
    hledani++;
    pole.value = '';
    stav.textContent = '';
    vypis([]);
    $('gps').disabled = false;
    $('mapa-text').value = '';
    $('otevrit-mapu').href = adresaMapy(misto());
    okno.showModal();
    ceskeObce().catch(() => {});
  });
  $('zavrit-misto').addEventListener('click', () => okno.close());
  pole.addEventListener('input', najdi);
  $('hledani').addEventListener('submit', (e) => {
    e.preventDefault();
    if (nalezene.length) hotovo(nalezene[0]);
  });
  $('nalezene').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) hotovo(nalezene[b.dataset.i]);
  });

  $('gps').addEventListener('click', () => {
    if (!navigator.geolocation) { stav.textContent = 'Toto zařízení polohu neposkytuje. Vyhledejte obec.'; return; }
    const moje = otevreni;
    $('gps').disabled = true;
    stav.textContent = 'Zjišťuji polohu…';
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => { if (moje === otevreni) pouzij({ lat: c.latitude, lon: c.longitude, vyska: c.altitude }, 'GPS'); },
      (e) => {
        if (moje !== otevreni) return;
        $('gps').disabled = false;
        stav.textContent = CHYBY_POLOHY[e.code] ?? CHYBY_POLOHY[2];
      },
      { timeout: 20000, maximumAge: 600000 },
    );
  });

  // na počítači stačí hledání a souřadnice
  $('z-mapy').hidden = !matchMedia('(pointer: coarse)').matches;
  $('mapa-formular').addEventListener('submit', (e) => {
    e.preventDefault();
    const s = souradniceZTextu($('mapa-text').value);
    if (s) pouzij(s, 'mapa');
    else {
      stav.textContent = 'V textu nejsou souřadnice. Zkrácené odkazy je neobsahují, zkopírujte z mapy přímo souřadnice.';
      stav.scrollIntoView({ block: 'nearest' });
    }
  });

  $('souradnice').addEventListener('submit', (e) => {
    e.preventDefault();
    const lat = cislo($('lat').value, -90, 90), lon = cislo($('lon').value, -180, 180);
    const text = $('vyska').value, vyska = text.trim() ? cislo(text, -500, 9000) : null;
    if (lat === null || lon === null || (text.trim() && vyska === null)) {
      stav.textContent = 'Zadejte šířku od −90 do 90 a délku od −180 do 180 stupňů, například 48,85 a 14,21. Výška je v metrech.';
      return;
    }
    pouzij({ lat, lon, vyska }, 'souřadnice');
  });
}
