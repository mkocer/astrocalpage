// Pohled Skyview: mapa oblohy na plátně (canvas). Celá obloha v kruhu, nebo výřez s obzorem dole,
// který se posouvá tahem a přibližuje dvěma prsty, kolečkem nebo tlačítky. Na telefonu se výřez
// může natáčet podle toho, kam míří záda telefonu (tlačítko s telefonem).
// Čas, místo a vybrané těleso dodává dnes.js; klepnutí vybere těleso, objekt nebo souhvězdí,
// klepnutí na jinou hvězdu ukáže její označení a jasnost.

import { hvezdy6, hvezdy7, caryHvezd, hraniceSouhvezdi, mlecnaDraha, deklinaceMrizka } from '../data.js';
import { RAD, SKLON_EKLIPTIKY } from '../jadro/efemerida.js';
import { krajina } from '../kresba/krajina.js';
import { katalog, naDatum, caryZeSouboru, caryNaDatum, hraniceZeSouboru, hraniceNaDatum, mlecnaZeSouboru, mlecnaNaDatum, obzorovy, promitani, polomerHvezdy, mezOblohy, svitMesice, zVyskyAzimutu, vyskaAzimut, kruzniceVysky, smerTelefonu, alfaKSeveru, magnetickaDeklinace, vyhladSmer, BARVY_HVEZD } from '../jadro/hvezdy.js';
import { tahSymbolu, plnySymbol, BARVY } from '../kresba/symboly.js';
import { mesicePlanety } from '../jadro/mesice.js';
import { ZBLIZKA } from './zblizka.js';
import { nastavJas, jas } from './rezim.js';

const NEJVETSI = 900;       // px, strana mapy; víc by na velké obrazovce bylo zbytečné
const DOSAH = 22;           // px, jak daleko od středu klepnutí se těleso ještě vybere
const DOSAH_HVEZDY = 14;    // px, totéž pro hvězdu z katalogu (je jich hustě)
const POPSANE = 1.6;        // mag, pojmenované hvězdy jasnější než tohle mají jméno, když se vejde
const OBJEKTY_DO = 6;       // mag, slabší deep-sky objekty se na celé obloze nekreslí
const DALEKOHLED_DO = 30;   // °, od jakého výřezu jsou vidět dvojhvězdy a objekty jen pro dalekohled
const JAKO_TRIEDR = 15;     // °, od jakého výřezu se mapa kreslí jako v okuláru: objekty obrysem skutečné velikosti, výběr rohy
const DRZENI = 450;         // ms podržení prstu na mapě, které dočasně schová všechno kromě hvězd
const POLE = [5, 180];      // rozsah zorného pole výřezu ve stupních; 180 = celá obloha
const KROK = 1.6;           // násobek pole na jedno klepnutí na + nebo −
const POHYB = 6;            // px, od kolika jde o tah, ne o klepnutí
// běžné triedry: zorné pole ve stupních (skutečné se mezi modely liší, proto i vlastní hodnota)
// předvolby zorného pole jsou jen příklady (skutečné pole se liší podle modelu, v nápovědě je to řečeno);
// 10×50 podle triedru autora, Bresser Corvette 10×50 WP: 105 m na 1 000 m, tedy 6°
const TRIEDRY = [['7×50', 7.1], ['8×42', 7], ['10×50', 6], ['15×70', 4.4]];
const TRIEDRY_ZAKLAD = ['10×50', '8×42'];
const TRIEDRU_NEJVYS = 2;   // víc kruhů se popisky překrývá
const cisloCz = (x) => String(x).replace('.', ',');
const PRESNOST = 25;        // °, horší udávaná přesnost kompasu (Safari) vyvolá výzvu ke kalibraci
const MESICE_DO = 20;       // °, od jakého zorného pole jsou vidět měsíce Jupiteru a Saturnu (jména od poloviny)
const POLOMER_MESICE = 1737.4;   // km
const POLOMER_SLUNCE = 695700;   // km
const NEJMENSI_KOTOUC = 7;       // px; větší než nejjasnější planeta (tečka do 6 px), skutečný kotouč na celé obloze má ~1,5 px
const SRPEK = 0.2;          // nejmenší osvětlení, jak se kreslí malý Měsíc
const ZAVOJ = 0.72;         // krytí země pod obzorem; obloha pod ní prosvítá zastřeně
const KLIC_VRSTEV = 'astrocal-vrstvy';
// vrstvy mapy, které jde vypnout v okénku (dlouhé podržení tlačítka s Velkým vozem); hvězdy vypnout nejdou
const VRSTVY = [
  ['cary', 'čáry souhvězdí'], ['hranice', 'hranice souhvězdí'], ['nazvySouhvezdi', 'názvy souhvězdí'], ['nazvyHvezd', 'názvy hvězd'],
  ['mlecna', 'Mléčná dráha'], ['ekliptika', 'ekliptika'], ['kruznice', 'kružnice výšky 30° a 60°'], ['objekty', 'deep-sky objekty'],
  ['roje', 'radianty meteorických rojů'], ['druzice', 'družice'], ['mesice', 'měsíce Jupiteru a Saturnu'],
];
const PLANETY_TECKOU = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
// ekliptika jako body po 2° v rovníku a ekvinokciu data (stejná soustava jako polohy objektů)
const EKLIPTIKA = Array.from({ length: 181 }, (_, i) => {
  const l = 2 * i * RAD;
  return [Math.cos(l), Math.sin(l) * Math.cos(SKLON_EKLIPTIKY), Math.sin(l) * Math.sin(SKLON_EKLIPTIKY)];
});
const STRANY = [['S', 0], ['SV', 45], ['V', 90], ['JV', 135], ['J', 180], ['JZ', 225], ['Z', 270], ['SZ', 315]];

const css = () => getComputedStyle(document.documentElement);
/** Barva z proměnné CSS; BARVY mají tvar var(--t-…). */
const barva = (s, v) => s.getPropertyValue(v.startsWith('var(') ? v.slice(4, -1) : v).trim();
const omez = (x, a, b) => Math.max(a, Math.min(b, x));

export function skyview(obal, vyber, zblizka = () => {}) {
  let minuleKlepnuti = null;   // dvojí klepnutí na planetu otevře okénko Zblízka
  const platno = document.createElement('canvas');
  platno.setAttribute('role', 'img');
  const tlacitko = (text, popis, akce) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sipka';
    b.textContent = text;
    b.setAttribute('aria-label', popis);
    b.title = popis;
    b.addEventListener('click', akce);
    return b;
  };
  const ovladani = document.createElement('div');
  ovladani.className = 'sky-ovladani';
  const celaB = tlacitko('Celá', 'Celá obloha', () => { vypniTelefon(); pohled = { ...pohled, pole: 180 }; prekresli(); });
  const vybraneB = tlacitko('◎', 'Natočit na vybrané', () => naVybrane());
  const nastaveniB = tlacitko('Nastavení', 'Nastavení mapy', () => otevriVrstvy());
  // ikony místo nápisů: klenba oblohy nad obzorem a šoupátka nastavení; název zůstává pro čtečku a jako bublina
  const svg = (obsah) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${obsah}</svg>`;
  celaB.innerHTML = svg('<path d="M3 18A9 9 0 0 1 21 18M1.5 18H22.5"/><path d="M9 11.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6Z M15 8l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5Z" fill="currentColor" stroke-width="1"/>');
  nastaveniB.innerHTML = svg('<path d="M3 6H21M3 12H21M3 18H21" stroke-width="1.8"/><circle cx="9" cy="6" r="2.4" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2.4" fill="currentColor" stroke="none"/><circle cx="8" cy="18" r="2.4" fill="currentColor" stroke="none"/>');
  const mensiB = tlacitko('−', 'Oddálit', () => priblizit(KROK));
  const vetsiB = tlacitko('+', 'Přiblížit', () => priblizit(1 / KROK));
  const poleT = document.createElement('span');
  poleT.className = 'sky-pole';
  // namíření telefonem jen tam, kde je dotyk a čidlo natočení
  const podpora = typeof DeviceOrientationEvent !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const namiritB = tlacitko('Namířit', 'Namířit telefonem', () => (telefon ? vypniTelefon() : zapniTelefon()));
  // ikona telefonu místo textu: obrys, displej a reproduktor; barva z textu tlačítka
  namiritB.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="6.5" y="2.5" width="11" height="19" rx="2.2"/><path d="M10.5 5.5h3M11 18.5h2"/></svg>';
  // Klepání na Velký vůz přepíná dokola vrstvy souhvězdí: 0 všechno, 1 bez čar a hranic, 2 navíc bez názvů.
  // Mění přímo zaškrtnutí v nastavení mapy, nic se nezdvojuje; ikona ukazuje stav: čáry plné, tečkované, žádné.
  const SOUHVEZDI = ['Souhvězdí: čáry, hranice a názvy', 'Souhvězdí: jen názvy', 'Souhvězdí: bez čar, hranic a názvů'];
  /** Přesný stav 0–2, nebo null, když je v nastavení zapnuté něco jiného (třeba jen hranice). */
  const presnyStav = () => {
    const [c, h, n] = [ma('cary'), ma('hranice'), ma('nazvySouhvezdi')];
    return c && h && n ? 0 : !c && !h && n ? 1 : !c && !h && !n ? 2 : null;
  };
  const stavSouhvezdi = () => presnyStav() ?? 1;   // smíšený stav má ikonu s tečkovanými čarami
  const caryB = tlacitko('Čáry', SOUHVEZDI[0], () => {
    const ted = presnyStav(), dalsi = ted === null ? 0 : (ted + 1) % 3;   // ze smíšeného stavu zapne všechno
    volby = { ...volby, cary: dalsi === 0, hranice: dalsi === 0, nazvySouhvezdi: dalsi !== 2 };
    try { localStorage.setItem(KLIC_VRSTEV, JSON.stringify(volby)); } catch { /* platí do zavření */ }
    prekresli();
  });
  caryB.classList.add('cary');
  const VUZ = [[2, 8], [6, 6.5], [9.5, 7.5], [13, 9.5], [21, 10], [20.5, 16], [13.5, 15], [13, 9.5]];
  const ikonaCar = (stav) => '<svg viewBox="1 4 22 14" width="27" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'
    + (stav === 2 ? '' : `<path d="M${VUZ.map(([x, y]) => `${x} ${y}`).join('L')}" stroke-width="${stav ? 1 : 1.3}"${stav ? ' stroke-dasharray="1 2.5" opacity=".6"' : ''}/>`)
    + VUZ.slice(0, 7).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="currentColor" stroke="none"/>`).join('')
    + '</svg>';
  let ikonaCarStav = null;
  const doladitB = tlacitko('Doladit', 'Doladit směr podle vybraného tělesa uprostřed', () => doladit());
  // zaměřovač se šipkami k sobě: posune výřez tak, aby vybrané těleso bylo uprostřed
  doladitB.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    + '<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 9.5L7 12l-2.5 2.5M19.5 9.5L17 12l2.5 2.5"/></svg>';
  namiritB.hidden = !podpora;
  ovladani.append(celaB, vybraneB, caryB, nastaveniB, namiritB, doladitB, poleT, mensiB, vetsiB);
  const zprava = document.createElement('p');
  zprava.className = 'sky-zprava';
  zprava.setAttribute('aria-live', 'polite');
  obal.replaceChildren(platno, ovladani, zprava);

  let kat = null, kat7 = null, cary = null, hranice = null, mlecna = null, nacitani = null, nacitani7 = null, chybaDat = false;
  let rokDat = null, hvezdyRoku = null, hvezdy7Roku = null, caryRoku = null, hraniceRoku = null, mlecnaRoku = null;
  let posledni = null, zasahy = [], vybranyBod = null, nahled = false;   // nahled: podržený prst, jen hvězdy
  let klepnuta = null, hledejHvezdu = () => null;   // hvězda z katalogu ukázaná klepnutím: { k: kat nebo kat7, i }
  let pohled = { alt: 90, az: 180, pole: 180 };
  try { localStorage.removeItem('astrocal-cary-vypnute'); } catch { /* dřívější filtr čar, už se nepoužívá */ }
  let volby = { planety: 'symboly', popisky: 'bezne', obloha: 'tmave', triedry: TRIEDRY_ZAKLAD, vlastniPole: null, kruhy: false };   // vypnutá vrstva má false, ostatní se ukazují
  try { volby = { ...volby, ...JSON.parse(localStorage.getItem(KLIC_VRSTEV) || '{}') }; } catch { /* bez úložiště vše */ }
  const ma = (k) => volby[k] !== false;
  /** Velikost písma na mapě; větší popisky pro čtení venku a ve tmě. */
  const pismoMapy = (px) => Math.round(px * (volby.popisky === 'vetsi' ? 1.3 : 1));
  /** Kruhy triedru ve výřezu: [[popisek, pole]], od nejmenšího. */
  const kruhyTriedru = () => volby.triedry
    .map((k) => (k === 'vlastni' ? (volby.vlastniPole ? [`vlastní ${cisloCz(volby.vlastniPole)}°`, volby.vlastniPole] : null) : TRIEDRY.find(([n]) => n === k)))
    .filter(Boolean).map(([n, u]) => (n.endsWith('°') ? [n, u] : [`${n} ${cisloCz(u)}°`, u])).sort((a, b) => a[1] - b[1]);
  /** Zaškrtnutí triedru nebo zadané pole; třetí zaškrtnutý vytlačí nejstarší. */
  function zmenTriedr(v, t) {
    let { triedry, vlastniPole } = v;
    if (t.id === 'triedr-pole') {
      // zadané pole (1–15°, desetinná čárka i tečka) rovnou zapne vlastní kruh; nesmysl pole smaže
      const u = Number(String(t.value).trim().replace(',', '.'));
      vlastniPole = u >= 1 && u <= 15 ? Math.round(u * 10) / 10 : null;
      t.value = vlastniPole ? cisloCz(vlastniPole) : '';
      if (vlastniPole && !triedry.includes('vlastni')) triedry = [...triedry, 'vlastni'].slice(-TRIEDRU_NEJVYS);
    } else if (t.id === 'triedr-kruhy') {
      return { ...v, kruhy: t.checked };
    } else {
      const k = t.dataset.triedr;
      triedry = t.checked ? [...triedry.filter((x) => x !== k), k].slice(-TRIEDRU_NEJVYS) : triedry.filter((x) => x !== k);
    }
    oknoV.querySelectorAll('[data-triedr]').forEach((i) => { i.checked = triedry.includes(i.dataset.triedr); });
    // kdo vybírá triedr, chce jeho kruhy vidět
    const kruhy = v.kruhy || (t.checked !== false && triedry.length > 0);
    document.getElementById('triedr-kruhy').checked = kruhy;
    return { ...v, triedry, vlastniPole, kruhy };
  }

  const oknoV = document.getElementById('okno-vrstvy');
  function otevriVrstvy() {
    if (!oknoV) return;
    const seznam = document.getElementById('vrstvy-seznam');
    seznam.querySelectorAll('label').forEach((l) => l.remove());
    for (const [k, nazev] of VRSTVY) {
      const l = document.createElement('label');
      l.innerHTML = `<input type="checkbox" data-vrstva="${k}"${ma(k) ? ' checked' : ''}> ${nazev}`;
      seznam.append(l);
    }
    for (const r of oknoV.querySelectorAll('input[name=planety]')) r.checked = r.value === volby.planety;
    for (const r of oknoV.querySelectorAll('input[name=obloha]')) r.checked = r.value === volby.obloha;
    for (const r of oknoV.querySelectorAll('input[name=popisky]')) r.checked = r.value === volby.popisky;
    document.getElementById('jas-cervene').value = jas();
    const triedry = document.getElementById('vrstvy-triedr'), vlastni = triedry.querySelector('[data-triedr=vlastni]').closest('label');
    triedry.querySelectorAll('label.preset').forEach((l) => l.remove());
    for (const [nazev, u] of TRIEDRY) {
      const l = document.createElement('label');
      l.className = 'preset';
      l.innerHTML = `<input type="checkbox" data-triedr="${nazev}"${volby.triedry.includes(nazev) ? ' checked' : ''}> ${nazev}, ${cisloCz(u)}°`;
      vlastni.before(l);
    }
    triedry.querySelector('[data-triedr=vlastni]').checked = volby.triedry.includes('vlastni');
    document.getElementById('triedr-pole').value = volby.vlastniPole ? cisloCz(volby.vlastniPole) : '';
    document.getElementById('triedr-kruhy').checked = volby.kruhy;
    if (!oknoV.open) oknoV.showModal();
  }
  if (oknoV) {
    document.getElementById('zavrit-vrstvy').addEventListener('click', () => oknoV.close());
    // jas se mění hned při tahu posuvníkem a platí pro celou stránku, ne jen pro mapu
    oknoV.addEventListener('input', (e) => { if (e.target.id === 'jas-cervene') nastavJas(Number(e.target.value)); });
    oknoV.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'jas-cervene') return;
      if (t.dataset.vrstva) volby = { ...volby, [t.dataset.vrstva]: t.checked };
      else if (t.name === 'planety') volby = { ...volby, planety: t.value };
      else if (t.name === 'obloha') volby = { ...volby, obloha: t.value };
      else if (t.name === 'popisky') volby = { ...volby, popisky: t.value };
      else if (t.dataset.triedr || t.id === 'triedr-pole' || t.id === 'triedr-kruhy') volby = zmenTriedr(volby, t);
      try { localStorage.setItem(KLIC_VRSTEV, JSON.stringify(volby)); } catch { /* platí do zavření */ }
      prekresli();
    });
  }

  const cela = () => pohled.pole >= POLE[1];

  // telefon: {typ, posluchac, v (vyhlazený směr zad), posun (° azimutu z doladění), deklinace, zamek, hlidac}
  let telefon = null;

  async function zapniTelefon() {
    zprava.textContent = '';
    // Safari se musí zeptat na povolení, a to jen po klepnutí
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      let odpoved = 'denied';
      try { odpoved = await DeviceOrientationEvent.requestPermission(); } catch { /* zamítnuto */ }
      if (odpoved !== 'granted') {
        zprava.textContent = 'Bez povolení pohybu a orientace nemůže telefon mapu natáčet. Povolíte je po novém načtení stránky, nebo v Nastavení → Safari.';
        return;
      }
    }
    const absolutni = 'ondeviceorientationabsolute' in window;
    const t = { typ: absolutni ? 'deviceorientationabsolute' : 'deviceorientation', v: null, posun: 0, deklinace: 0, zamek: null, kalibrace: false };
    t.posluchac = (e) => {
      const kurz = e.webkitCompassHeading;
      if (e.beta == null || (kurz == null && (e.alpha == null || !(absolutni || e.absolute)))) return;
      const smer = smerTelefonu(alfaKSeveru({ alfa: e.alpha, kurz }, t.deklinace), e.beta, e.gamma ?? 0);
      const n = zVyskyAzimutu(smer.alt, smer.az);
      t.v = vyhladSmer(t.v, n);
      const p = vyskaAzimut(t.v), az = ((p.az + t.posun) % 360 + 360) % 360;
      // změnu pod 0,05° nekreslit, šetří baterii
      const zmena = Math.abs(p.alt - pohled.alt) + Math.abs(((az - pohled.az + 540) % 360) - 180) * Math.cos(p.alt * RAD);
      if (zmena < 0.05 && t.kalibrace === (e.webkitCompassAccuracy != null && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > PRESNOST))) return;
      pohled = { ...pohled, alt: p.alt, az };
      const nepresny = e.webkitCompassAccuracy != null && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > PRESNOST);
      if (nepresny !== t.kalibrace) {
        t.kalibrace = nepresny;
        zprava.textContent = nepresny ? 'Kompas je nepřesný. Opište telefonem ve vzduchu několikrát osmičku, dál od kovu.' : '';
      }
      prekresli();
    };
    telefon = t;
    addEventListener(t.typ, t.posluchac);
    // čidlo, které nic neposílá (počítač s dotykem, zakázané v prohlížeči)
    t.hlidac = setTimeout(() => {
      if (telefon === t && !t.v) {
        vypniTelefon();
        zprava.textContent = 'Tento prohlížeč neposílá natočení telefonu ke světovým stranám. Mapu posouvejte prstem.';
      }
    }, 3000);
    if (cela()) pohled = { ...pohled, pole: 90 };
    deklinaceMrizka().then((d) => {
      const m = posledni?.misto;
      if (telefon === t && m) t.deklinace = magnetickaDeklinace(d, posledni.rok, m.lat / RAD, m.lon / RAD) ?? 0;
    }).catch(() => { /* bez deklinace; doladění ji nahradí */ });
    zamkni(t);
    prekresli();
  }

  /** Displej při míření nezhasne (Wake Lock); po návratu do aplikace se zámek obnoví. */
  async function zamkni(t) {
    try { t.zamek = await navigator.wakeLock?.request('screen'); } catch { /* nepodporuje nebo odmítnuto */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (telefon && document.visibilityState === 'visible') zamkni(telefon);
  });

  function vypniTelefon() {
    if (!telefon) return;
    removeEventListener(telefon.typ, telefon.posluchac);
    clearTimeout(telefon.hlidac);
    telefon.zamek?.release().catch(() => {});
    telefon = null;
    zprava.textContent = '';
    prekresli();
  }

  /** Vybrané těleso je uprostřed výřezu: rozdíl azimutu se odečte (nepřesný kompas, kov poblíž). */
  function doladit() {
    const v = posledni?.polohy[posledni.vybrane];
    if (!telefon || !v) return;
    telefon.posun = ((telefon.posun + v.az - pohled.az + 540) % 360) - 180;
    zprava.textContent = `Směr doladěn o ${Math.round(telefon.posun)}° podle: ${posledni.nazvy(posledni.vybrane)}.`;
    prekresli();
  }

  /** Zkratka souhvězdí vybraného objektu (souhvězdí samotného, nebo toho, ve kterém objekt leží). */
  const souhvezdiVybraneho = (stav) => {
    const o = stav.objekty.find((x) => x.klic === stav.vybrane);
    const sh = o && (o.druh === 'constellation' ? o : stav.objekty.find((x) => x.druh === 'constellation' && x.nazev === o.souhvezdi));
    return sh?.oznaceni[1] ?? null;
  };

  function nacti() {
    nacitani ??= Promise.all([hvezdy6(), caryHvezd(), hraniceSouhvezdi(), mlecnaDraha()]).then(([h, c, b, m]) => {
      kat = katalog(h);
      cary = caryZeSouboru(c);
      hranice = hraniceZeSouboru(b);
      mlecna = mlecnaZeSouboru(m);
      prekresli();
    }).catch((e) => { console.error(e); chybaDat = true; nacitani = null; prekresli(); });
  }
  function nacti7() {
    nacitani7 ??= hvezdy7().then((h) => { kat7 = katalog(h); hvezdy7Roku = null; prekresli(); })
      .catch((e) => { console.error(e); nacitani7 = null; });
  }

  function proRok(rok) {
    if (rokDat !== rok) {
      const m = kat.matice[rok];
      hvezdyRoku = naDatum(kat, m);
      caryRoku = caryNaDatum(cary, m);
      hraniceRoku = hraniceNaDatum(hranice, m);
      mlecnaRoku = mlecnaNaDatum(mlecna, m);
      hvezdy7Roku = null;
      rokDat = rok;
    }
    if (kat7 && !hvezdy7Roku) hvezdy7Roku = naDatum(kat7, kat.matice[rok]);
  }

  let snimek = 0;
  /** Překreslí nejvýš jednou za snímek obrazovky (tah a dva prsty posílají události častěji). */
  /** Strana mapy v px: šířka sloupce, nejvýš NEJVETSI; na počítači se k pásu pod mapou klidně roluje. */
  function velikost() {
    return Math.min(obal.clientWidth, NEJVETSI);
  }

  function prekresli() {
    if (!posledni || snimek) return;
    snimek = requestAnimationFrame(() => { snimek = 0; kresli(posledni); });
  }

  /** stav: {misto, hvezdnyCas, rok, polohy, nazvy, vybrane, objekty, druhy} */
  function kresli(stav) {
    posledni = stav;
    const d = velikost();
    if (!d) { vypniTelefon(); return; }
    if (!kat && !chybaDat) nacti();
    const dpr = devicePixelRatio || 1;
    if (platno.width !== Math.round(d * dpr) || platno.height !== platno.width) {   // výchozí plátno je 300 × 150
      platno.width = Math.round(d * dpr);
      platno.height = Math.round(d * dpr);
      platno.style.width = `${d}px`;
    }
    const c = platno.getContext('2d'), s = css();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, d, d);
    if (telefon && cela()) vypniTelefon();   // oddálení až na celou oblohu míření ukončí
    const celaObloha = cela();
    const R = d / 2 - 2, stred = d / 2;
    const { alt, az, pole } = celaObloha ? { alt: 90, az: 180, pole: 180 } : pohled;
    // cisty: podržený prst, jen hvězdy a tělesa bez popisků; okular: přiblíženo zhruba na zorné pole triedru
    const cisty = nahled, okular = !celaObloha && pole <= JAKO_TRIEDR;
    // tmavost oblohy a svítící Měsíc ubírají slabé hvězdy a objekty, jak to venku opravdu vypadá
    const mez = mezOblohy(pole, volby.obloha, svitMesice(stav.polohy.moon?.alt ?? -90, stav.osvetleniMesice ?? 0));
    if (mez > 6 && !kat7) nacti7();
    const promitni = promitani({ alt, az, pole, sirka: celaObloha ? 2 * R : d });
    const obz = obzorovy(stav.misto, stav.hvezdnyCas);
    const bod = (v) => { const p = promitni(v); return p && [stred + p[0], stred + p[1]]; };
    const naMape = (p) => p && (celaObloha ? Math.hypot(p[0] - stred, p[1] - stred) < R + 10 : p[0] > -20 && p[0] < d + 20 && p[1] > -20 && p[1] < d + 20);
    const pismo = getComputedStyle(document.body).fontFamily;
    zasahy = [];
    /** Úhlový poloměr tělesa (°) v pixelech mapy v místě tělesa. */
    const polomerNaMape = (p0, uhel) => {
      const a = bod(zVyskyAzimutu(p0.alt, p0.az)), b = bod(zVyskyAzimutu(p0.alt + (p0.alt > 80 ? -uhel : uhel), p0.az));
      return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
    };
    /** Směr na mapě (radiány, jako atan2 v pixelech) od tělesa ke Slunci. */
    const smerKeSlunci = (p0, slunce) => {
      const m = zVyskyAzimutu(p0.alt, p0.az), sv = zVyskyAzimutu(slunce.alt, slunce.az);
      const k = sv[0] * m[0] + sv[1] * m[1] + sv[2] * m[2], t = sv.map((x, i) => x - k * m[i]), n = Math.hypot(...t) || 1;
      const e = 0.5 * RAD, q = m.map((x, i) => x * Math.cos(e) + t[i] / n * Math.sin(e));
      const a = bod(m), b = bod(q);
      return a && b ? Math.atan2(b[1] - a[1], b[0] - a[0]) : 0;
    };
    const kHvezde = (k, xyz, i) => {   // bod hvězdy na mapě, nebo null
      const o = obz(xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]);
      if (o[2] < 0 && celaObloha) return null;
      const p = bod(o);
      return naMape(p) ? p : null;
    };
    const vrstvy = () => [[kat, hvezdyRoku], ...(mez > 6 && kat7 && hvezdy7Roku ? [[kat7, hvezdy7Roku]] : [])];
    hledejHvezdu = (x, y) => {   // nejbližší kreslená hvězda; jasnější má přednost, když jsou blízko u sebe
      if (!kat || !hvezdyRoku) return null;
      let nej = null, skore = Infinity;
      for (const [k, xyz] of vrstvy()) {
        for (let i = 0; i < k.n && k.mag[i] <= mez; i++) {
          const p = kHvezde(k, xyz, i);
          if (!p) continue;
          const vzd = Math.hypot(p[0] - x, p[1] - y);
          if (vzd < DOSAH_HVEZDY && vzd + 2 * k.mag[i] < skore) { skore = vzd + 2 * k.mag[i]; nej = { k, i }; }
        }
      }
      return nej;
    };

    c.save();
    c.beginPath();
    if (celaObloha) c.arc(stred, stred, R, 0, 2 * Math.PI); else c.rect(0, 0, d, d);
    c.fillStyle = barva(s, '--hlubina');
    c.fill();
    c.clip();

    // Mléčná dráha: stupně jasu přes sebe, každý slabě
    if (kat && ma('mlecna') && volby.obloha !== 'mesto') {   // z města Mléčná dráha vidět není
      proRok(stav.rok);
      c.fillStyle = barva(s, '--t-star');
      c.globalAlpha = 0.07;
      // Mnohoúhelník s bodem skoro za zády se vynechá: měří nejvýš asi 67°, takže do obrazu nezasahuje,
      // a promítnutý by se obrátil naruby.
      for (const stupen of mlecnaRoku) {
        c.beginPath();
        for (const m of stupen) {
          const okraje = m.map((okraj) => okraj.map((v) => promitni(obz(...v))));
          if (okraje.some((o) => o.includes(null))) continue;
          for (const o of okraje) {
            o.forEach((p, i) => (i ? c.lineTo(stred + p[0], stred + p[1]) : c.moveTo(stred + p[0], stred + p[1])));
            c.closePath();
          }
        }
        c.fill('evenodd');
      }
      c.globalAlpha = 1;
    }

    // záře nad obzorem (světlo z obcí a vzduch u obzoru), pod hvězdami
    c.fillStyle = barva(s, '--zare');
    c.globalAlpha = 0.035;
    for (const z of ZARE) silueta(c, promitni, stred, d, z, 0);
    c.globalAlpha = 1;

    // kružnice výšky 30° a 60°
    c.strokeStyle = barva(s, '--radek');
    c.lineWidth = 1;
    if (ma('kruznice') && !cisty) for (const h of [30, 60]) kruznice(c, kruzniceVysky(promitni, h), stred, d);

    if (kat) {
      proRok(stav.rok);
      const lomena = (l) => {
        let pred = null;
        for (const v of l) {
          const o = obz(...v), p = !celaObloha || o[2] > -0.3 ? bod(o) : null;   // ve výřezu i pod obzorem (pod závojem země)
          if (p && pred && Math.hypot(p[0] - pred[0], p[1] - pred[1]) < 2 * d) c.lineTo(...p); else if (p) c.moveTo(...p);
          pred = p;
        }
      };
      // hranice souhvězdí tečkovaně, hranice souhvězdí vybraného objektu zlatě
      const zvyraznene = souhvezdiVybraneho(stav);
      c.setLineDash([2, 3]);
      c.strokeStyle = barva(s, '--astronomicky');
      c.globalAlpha = 0.5;
      c.lineWidth = 0.8;
      c.beginPath();
      if (ma('hranice') && !cisty) for (const h of hraniceRoku) if (!h.c.includes(zvyraznene)) lomena(h.body);
      c.stroke();
      if (zvyraznene && !cisty) {
        // v okuláru hranice vidět není, proto při přiblížení jen slabě
        c.strokeStyle = barva(s, '--zlato');
        c.globalAlpha = okular ? 0.3 : 0.75;
        c.lineWidth = okular ? 1 : 1.2;
        c.beginPath();
        for (const h of hraniceRoku) if (h.c.includes(zvyraznene)) lomena(h.body);
        c.stroke();
      }
      c.setLineDash([]);
      c.globalAlpha = 1;

      // ekliptika jemně čárkovaně barvou Slunce; vypíná se s čarami souhvězdí
      if (ma('ekliptika') && !cisty) {
        c.strokeStyle = barva(s, '--t-sun');
        c.globalAlpha = 0.35;
        c.lineWidth = 1;
        c.setLineDash([6, 5]);
        c.beginPath();
        lomena(EKLIPTIKA);
        c.stroke();
        c.setLineDash([]);
        c.globalAlpha = 1;
      }

      // čáry souhvězdí
      c.strokeStyle = barva(s, '--astronomicky');
      c.lineWidth = 1;
      c.beginPath();
      if (ma('cary') && !cisty) for (const lomene of Object.values(caryRoku)) for (const l of lomene) lomena(l);
      c.stroke();

      // hvězdy od nejjasnější po mez, po skupinách barvy podle B−V; v červeném režimu jednou barvou
      const jednobarevne = barva(s, '--hvezdy-barevne') === '0', zakladni = barva(s, '--t-star');
      const hvezdy = (k, xyz) => k.skupiny.forEach((skupina, b) => {
        c.fillStyle = jednobarevne ? zakladni : BARVY_HVEZD[b];
        for (const i of skupina) {
          if (k.mag[i] > mez) break;
          const o = obz(xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]);
          if (o[2] < 0 && celaObloha) continue;
          const p = bod(o);
          if (!naMape(p)) continue;
          c.globalAlpha = Math.min(1, 0.45 + 0.3 * (mez - k.mag[i]));
          c.beginPath();
          c.arc(p[0], p[1], polomerHvezdy(k.mag[i], mez), 0, 2 * Math.PI);
          c.fill();
        }
      });
      hvezdy(kat, hvezdyRoku);
      if (mez > 6 && kat7 && hvezdy7Roku) hvezdy(kat7, hvezdy7Roku);
      c.globalAlpha = 1;
    }

    // země pod obzorem (ve výřezu) jako závoj přes zastřenou oblohu, vymyšlené kopce a obzor
    const obzor = kruzniceVysky(promitni, 0);
    if (!celaObloha && obzor) {
      const nadir = promitni([0, 0, -1]);
      c.beginPath();
      if (obzor.primka) {
        const [a, b] = obzor.primka.map(([x, y]) => [stred + x, stred + y]);
        const smer = [b[0] - a[0], b[1] - a[1]], delka = Math.hypot(...smer), u = [smer[0] / delka * 4 * d, smer[1] / delka * 4 * d];
        let n = [-u[1], u[0]];
        const test = nadir ?? promitni(zVyskyAzimutu(-30, az));
        if (test && (test[0] + stred - a[0]) * n[0] + (test[1] + stred - a[1]) * n[1] < 0) n = [-n[0], -n[1]];
        c.moveTo(a[0] - u[0], a[1] - u[1]);
        c.lineTo(a[0] + u[0], a[1] + u[1]);
        c.lineTo(a[0] + u[0] + n[0], a[1] + u[1] + n[1]);
        c.lineTo(a[0] - u[0] + n[0], a[1] - u[1] + n[1]);
      } else {
        const uvnitr = nadir && Math.hypot(nadir[0] - obzor.x, nadir[1] - obzor.y) < obzor.r;
        if (!uvnitr) c.rect(-d, -d, 3 * d, 3 * d);
        c.arc(stred + obzor.x, stred + obzor.y, obzor.r, 0, 2 * Math.PI, !uvnitr);
      }
      c.fillStyle = barva(s, '--krajina-3');
      c.globalAlpha = ZAVOJ;
      c.fill('evenodd');
      c.globalAlpha = 1;
      kresliKrajinu(c, s, promitni, stred, d);
      c.strokeStyle = barva(s, '--nauticky');
      c.lineWidth = 1;
      c.globalAlpha = 0.5;   // matematický obzor jen slabě, ať krajina nepůsobí jako mořská hladina
      kruznice(c, obzor, stred, d);
      c.globalAlpha = 1;
    } else if (celaObloha) {
      kresliKrajinu(c, s, promitni, stred, d);
    }

    // souhvězdí, objekty a pojmenované hvězdy z objekty.json (polohy k datu)
    const naObloze = (o) => {
      const [ra, dec] = o.pos[stav.rok], a = ra * RAD, dd = dec * RAD;
      const v = obz(Math.cos(dd) * Math.cos(a), Math.cos(dd) * Math.sin(a), Math.sin(dd));
      if (v[2] < 0) return null;
      const p = bod(v);
      return naMape(p) ? p : null;
    };
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const popisky = [], obsazeno = [];
    const velke = pole <= 60;   // při přiblížení víc popisků a větší symboly objektů
    let rozmerVybraneho = 0;    // v okuláru poloměr rohů kolem vybraného objektu podle jeho skutečné velikosti
    /** Úhlový průměr (°) jako poloměr v px uprostřed výřezu. */
    const naPx = (prumer) => 2 * promitni.meritko * Math.tan(prumer / 4 * RAD);
    for (const o of cisty ? [] : stav.objekty) {
      const p = naObloze(o);
      if (!p) continue;
      const vybrany = o.klic === stav.vybrane;
      if (o.druh === 'constellation') {
        if (!ma('nazvySouhvezdi') && !vybrany) continue;
        popisky.push({ text: o.nazev, x: p[0], y: p[1], kotva: 'center', barva: BARVY.constellation, alfa: 0.75, poradi: 3 });
        zasahy.push({ k: o.klic, x: p[0], y: p[1], vaha: 1.5 });
      } else if (o.druh === 'meteor') {   // radiant aktivního roje: vždy se jménem
        if (!ma('roje') && !vybrany) continue;
        symbol(c, s, o.druh, p, velke ? 0.75 : 0.6, 1.4);
        popisky.push({ text: o.nazev, x: p[0] + 10, y: p[1], kotva: 'left', barva: BARVY.meteor, alfa: 0.95, poradi: 1.8 });
        zasahy.push({ k: o.klic, x: p[0], y: p[1], vaha: 1 });
      } else if (o.druh === 'star') {
        if (o.mag <= (velke ? 4 : POPSANE) && ma('nazvyHvezd')) popisky.push({ text: o.nazev, x: p[0] + 5, y: p[1], kotva: 'left', barva: '--popis', alfa: 1, poradi: 2 + o.mag / 10 });
        zasahy.push({ k: o.klic, x: p[0], y: p[1], vaha: 1 });
      } else if (vybrany || (ma('objekty') && (o.druh === 'double_star' || o.dalekohled ? velke && pole <= DALEKOHLED_DO : o.mag <= OBJEKTY_DO || velke))) {
        // dvojhvězdy a objekty jen pro dalekohled až při přiblížení, ty druhé ztlumené
        if (okular) {
          // jako v okuláru: bez symbolu, jen slabý obrys skutečné velikosti; vybraný dostane zlaté rohy níž
          const ro = o.velikost?.[0] ? naPx(o.velikost[0] / 60) : 0;
          if (vybrany) rozmerVybraneho = Math.max(ro * 1.08, 10);
          else {
            c.strokeStyle = barva(s, BARVY[o.druh]);
            c.globalAlpha = o.dalekohled ? 0.25 : 0.4;
            c.lineWidth = 1;
            c.setLineDash([3, 3]);
            c.beginPath();
            c.arc(p[0], p[1], Math.max(ro, 5), 0, 2 * Math.PI);
            c.stroke();
            c.setLineDash([]);
            c.globalAlpha = 1;
            popisky.push({ text: o.oznaceni[0] ?? o.nazev, x: p[0] + Math.max(ro, 5) * 0.72 + 4, y: p[1] - Math.max(ro, 5) * 0.72, kotva: 'left', barva: BARVY[o.druh], alfa: 0.7, poradi: 2.5 });
          }
        } else {
          if (o.dalekohled) c.globalAlpha = 0.55;
          symbol(c, s, o.druh, p, velke ? 0.65 : 0.45, 1.3);
          c.globalAlpha = 1;
          if (velke) popisky.push({ text: o.oznaceni[0] ?? o.nazev, x: p[0] + 9, y: p[1], kotva: 'left', barva: BARVY[o.druh], alfa: 0.9, poradi: 2.5 });
        }
        zasahy.push({ k: o.klic, x: p[0], y: p[1], vaha: 1 });
      }
    }

    // dráha přeletu vybrané družice: kde na ni svítí Slunce plně, ve stínu Země tečkovaně
    const draha = !ma('druzice') || cisty ? [] : stav.drahaDruzice ?? [];
    if (draha.length > 1) {
      c.strokeStyle = barva(s, '--t-satellite');
      c.lineWidth = 1.4;
      c.globalAlpha = 0.75;
      for (const svetlo of [true, false]) {
        c.setLineDash(svetlo ? [] : [2, 4]);
        c.beginPath();
        for (let i = 1; i < draha.length; i++) {
          const a = draha[i - 1], b = draha[i];
          if ((a.naSlunci && b.naSlunci) !== svetlo || Math.max(a.alt, b.alt) < 0) continue;
          const p = bod(zVyskyAzimutu(a.alt, a.az)), q = bod(zVyskyAzimutu(b.alt, b.az));
          if (p && q && Math.hypot(q[0] - p[0], q[1] - p[1]) < d) { c.moveTo(...p); c.lineTo(...q); }
        }
        c.stroke();
      }
      c.setLineDash([]);
      c.globalAlpha = 1;
    }

    // družice, na které svítí Slunce; ve stínu Země nejsou vidět
    c.fillStyle = barva(s, '--t-satellite');
    for (const z of stav.druzice ?? []) {
      if (!z.naSlunci || (!ma('druzice') && z.klic !== stav.vybrane)) continue;
      const p = bod(zVyskyAzimutu(z.alt, z.az));
      if (!naMape(p)) continue;
      c.beginPath();
      c.arc(p[0], p[1], z.mag !== null ? Math.max(1.8, polomerHvezdy(z.mag, mez)) : 1.8, 0, 2 * Math.PI);
      c.fill();
      if (z.stanice || velke) popisky.push({ text: z.nazev, x: p[0] + 6, y: p[1], kotva: 'left', barva: BARVY.satellite, alfa: 0.9, poradi: z.stanice ? 1.5 : 2.8 });
      zasahy.push({ k: z.klic, x: p[0], y: p[1], vaha: z.stanice ? 1 : 1.2 });
    }

    // Slunce, Měsíc, planety, vybraná kometa a družice
    let polomerVybraneho = 12;
    for (const [k, p0] of Object.entries(stav.polohy)) {
      if (!(p0.alt >= 0)) continue;
      const p = bod(zVyskyAzimutu(p0.alt, p0.az)), druh = stav.druhy[k] ?? k;
      if ((druh !== k && druh !== 'comet' && druh !== 'satellite') || !naMape(p)) continue;   // objekty už jsou nakreslené
      // Měsíc při přiblížení ve skutečné velikosti a fázi, osvětlená strana ke Slunci
      const rm = k === 'moon' && stav.osvetleniMesice !== undefined && p0.km ? polomerNaMape(p0, Math.asin(POLOMER_MESICE / p0.km) / RAD) : 0;
      const jakoNaObloze = volby.planety === 'tecky' || cisty;   // Slunce a Měsíc ve skutečné úhlové velikosti i bez přiblížení
      if (k === 'sun' && jakoNaObloze && p0.km) {
        const r = Math.max(NEJMENSI_KOTOUC, polomerNaMape(p0, Math.asin(POLOMER_SLUNCE / p0.km) / RAD));
        c.fillStyle = barva(s, BARVY.sun);
        c.beginPath();
        c.arc(p[0], p[1], r, 0, 2 * Math.PI);
        c.fill();
        if (k === stav.vybrane) polomerVybraneho = r + 4;
      } else if (k === 'moon' && stav.osvetleniMesice !== undefined && jakoNaObloze) {
        diskMesice(c, s, p, Math.max(NEJMENSI_KOTOUC, rm), stav.osvetleniMesice, smerKeSlunci(p0, stav.polohy.sun));
        if (k === stav.vybrane) polomerVybraneho = Math.max(NEJMENSI_KOTOUC, rm) + 4;
      } else if (k === 'moon' && stav.osvetleniMesice !== undefined) {   // vždy skutečná fáze a natočení, malý aspoň jako symbol
        // malý jako symbol: aspoň srpek (20 %), ať není kolem novu jen kolečko; ve skutečné velikosti skutečná fáze
        const maly = rm < 7;
        diskMesice(c, s, p, maly ? 6 * (velke ? 1.3 : 1) : rm, maly ? Math.max(stav.osvetleniMesice, SRPEK) : stav.osvetleniMesice, smerKeSlunci(p0, stav.polohy.sun));
        if (k === stav.vybrane) polomerVybraneho = rm + 4;
      } else if (jakoNaObloze && PLANETY_TECKOU.includes(k) && stav.jasnost) {
        // tečka podle jasnosti jako hvězda, jasné planety o něco větší než nejjasnější hvězdy
        const m = stav.jasnost(k) ?? 6, r = Math.min(6, Math.max(1.4, 0.6 + 0.55 * (mez - m)));
        c.fillStyle = barva(s, BARVY[k]);
        c.beginPath();
        c.arc(p[0], p[1], r, 0, 2 * Math.PI);
        c.fill();
      } else if ((k === 'jupiter' || k === 'saturn') && !celaObloha && pole <= MESICE_DO / 2) {
        c.fillStyle = barva(s, BARVY[k]);   // malý kotouček, ať symbol nezakryje blízké měsíce
        c.beginPath();
        c.arc(p[0], p[1], 3, 0, 2 * Math.PI);
        c.fill();
      } else symbol(c, s, druh, p, (k === 'sun' || k === 'moon' ? 0.75 : 0.6) * (velke ? 1.3 : 1), 1.6);
      if ((velke || druh === 'satellite') && druh !== 'comet') popisky.push({ text: stav.nazvy(k), x: p[0] + 13, y: p[1], kotva: 'left', barva: BARVY[druh], alfa: 1, poradi: 1 });
      zasahy.push({ k, x: p[0], y: p[1], vaha: 0.8 });
      obsazeno.push([p[0] - 8, p[1] - 8, p[0] + 8, p[1] + 8]);
    }

    // kruhy triedru kolem středu výřezu
    if (volby.kruhy && !celaObloha && !cisty) {
      c.strokeStyle = barva(s, '--zlato');
      c.fillStyle = barva(s, '--zlato');
      c.lineWidth = 1.2;
      c.setLineDash([5, 4]);
      c.font = `${pismoMapy(11)}px ${pismo}`;
      c.textAlign = 'left';
      kruhyTriedru().forEach(([text, u], i) => {
        const r = 2 * promitni.meritko * Math.tan(u / 4 * RAD), sm = i ? -1 : 1;   // menší kruh popsaný dole, větší nahoře
        c.beginPath();
        c.arc(stred, stred, r, 0, 2 * Math.PI);
        c.stroke();
        // popisek u kruhu, ale vždy celý uvnitř mapy (velký kruh přesahuje okraj)
        const w = c.measureText(text).width;
        const x = Math.max(4, Math.min(d - w - 4, stred + r * 0.72 + 4)), y = Math.max(12, Math.min(d - 8, stred + sm * (r * 0.72 + 6)));
        c.fillText(text, x, y);
        obsazeno.push([x - 2, y - 7, x + w + 2, y + 7]);
      });
      c.setLineDash([]);
      c.textAlign = 'center';
    }

    // hvězda ukázaná klepnutím: kroužek a označení s jasností, i ve stavu bez názvů
    if (klepnuta && !cisty && klepnuta.k.mag[klepnuta.i] <= mez) {
      const { k, i } = klepnuta, xyz = k === kat ? hvezdyRoku : hvezdy7Roku;
      const p = xyz && kHvezde(k, xyz, i);
      if (p) {
        c.strokeStyle = barva(s, '--popis');
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(p[0], p[1], 8, 0, 2 * Math.PI);
        c.stroke();
        const vpravo = p[0] > d - 110;
        popisky.push({ text: popisHvezdy(k, i), x: p[0] + (vpravo ? -12 : 12), y: p[1], kotva: vpravo ? 'right' : 'left', barva: '--popis', alfa: 1, poradi: 0.5 });
        obsazeno.push([p[0] - 8, p[1] - 8, p[0] + 8, p[1] + 8]);
      }
    }

    // vybrané má jméno vždy, ostatní popisky jen tam, kde se nepřekrývají
    const v = stav.polohy[stav.vybrane];
    vybranyBod = v ? zVyskyAzimutu(v.alt, v.az) : null;
    // ve výřezu je vidět i obloha pod obzorem: cíl tam dostane ztlumený čárkovaný kroužek, šipka jen mimo výřez
    const pod = v && !(v.alt >= 0), pv = v && (!pod || !celaObloha) && bod(vybranyBod);
    if (cisty) {
      // podržený prst: nic navíc, jen obloha
    } else if (pv && naMape(pv)) {
      c.strokeStyle = barva(s, '--zlato');
      c.lineWidth = 1.8;
      if (pod) { c.globalAlpha = 0.7; c.setLineDash([4, 3]); }
      c.beginPath();
      if (okular && !pod) {
        // jako v okuláru: čtyři rohy kolem skutečné velikosti, uvnitř volno pro hvězdy
        polomerVybraneho = rozmerVybraneho || Math.max(polomerVybraneho, 10);
        const q = polomerVybraneho, l = Math.max(4, q * 0.35);
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          c.moveTo(pv[0] + sx * q, pv[1] + sy * (q - l));
          c.lineTo(pv[0] + sx * q, pv[1] + sy * q);
          c.lineTo(pv[0] + sx * (q - l), pv[1] + sy * q);
        }
        c.lineWidth = 1.5;
      } else c.arc(pv[0], pv[1], polomerVybraneho, 0, 2 * Math.PI);
      c.stroke();
      c.globalAlpha = 1;
      c.setLineDash([]);
      const vpravo = pv[0] > d - (pod ? 200 : 90);
      const text = pod ? `${stav.nazvy(stav.vybrane)} · pod obzorem${stav.podObzorem ? `, ${stav.podObzorem}` : ''}` : stav.nazvy(stav.vybrane);
      popisky.push({ text, x: pv[0] + (vpravo ? -1 : 1) * (polomerVybraneho + 4), y: pv[1], kotva: vpravo ? 'right' : 'left', barva: '--zlato', alfa: pod ? 0.85 : 1, poradi: 0, tucne: true });
      obsazeno.push([pv[0] - polomerVybraneho, pv[1] - polomerVybraneho, pv[0] + polomerVybraneho, pv[1] + polomerVybraneho]);
    } else if (v && !celaObloha) {
      sipka(c, s, promitni, vybranyBod, stred, d, stav.nazvy(stav.vybrane), pismo, obsazeno);
    }

    // měsíce Jupiteru a Saturnu ve skutečném postavení, při přiblížení
    if (!celaObloha && pole <= MESICE_DO && stav.cas && ma('mesice')) {
      for (const planeta of ['jupiter', 'saturn']) {
        const p0 = stav.polohy[planeta];
        if (!p0 || !(p0.alt >= 0)) continue;
        const a = p0.ra * 15 * RAD, dd = p0.dec * RAD;
        const vp = [p0.km * Math.cos(dd) * Math.cos(a), p0.km * Math.cos(dd) * Math.sin(a), p0.km * Math.sin(dd)];
        const pp = bod(zVyskyAzimutu(p0.alt, p0.az));
        if (!naMape(pp)) continue;
        c.fillStyle = barva(s, '--t-star');
        for (const m of mesicePlanety(planeta, stav.cas, vp)) {
          const delka = Math.hypot(...m.v), p = bod(obz(m.v[0] / delka, m.v[1] / delka, m.v[2] / delka));
          if (!p || Math.hypot(p[0] - pp[0], p[1] - pp[1]) < 4.5) continue;   // u planety splývá
          c.globalAlpha = 0.9;
          c.beginPath();
          c.arc(p[0], p[1], Math.max(1.2, polomerHvezdy(m.mag, Math.max(mez, m.mag))), 0, 2 * Math.PI);
          c.fill();
          if (pole <= MESICE_DO / 2) popisky.push({ text: m.nazev, x: p[0], y: p[1] + 9, kotva: 'center', barva: '--popis', alfa: 0.8, poradi: 2.7 });
        }
        c.globalAlpha = 1;
      }
    }

    // světové strany na obzoru
    const strany = [];
    for (const [t, a] of STRANY) {
      if (celaObloha && t.length > 1) continue;
      const p = bod(zVyskyAzimutu(celaObloha ? 4 : 2, a));
      if (cisty || !p || !naMape(p) || p[0] < 8 || p[0] > d - 8 || p[1] < 8 || p[1] > d - 8) continue;
      strany.push([t, a, p]);
      obsazeno.push([p[0] - 10, p[1] - 10, p[0] + 10, p[1] + 10]);
    }

    popisky.sort((a, b) => a.poradi - b.poradi);
    for (const l of cisty ? [] : popisky) {
      c.font = `${l.tucne ? `600 ${pismoMapy(13)}px` : `${pismoMapy(11)}px`} ${pismo}`;
      const w = c.measureText(l.text).width, x0 = l.kotva === 'left' ? l.x : l.kotva === 'right' ? l.x - w : l.x - w / 2;
      const vy = pismoMapy(7), box = [x0 - 2, l.y - vy, x0 + w + 2, l.y + vy];
      const venku = celaObloha ? [box[0], box[2]].some((x) => Math.hypot(x - stred, l.y - stred) > R - 2) : box[0] < 2 || box[2] > d - 2;
      if (l.poradi >= 1 && (venku || obsazeno.some((o) => box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3]))) continue;
      obsazeno.push(box);
      c.globalAlpha = l.alfa;
      c.fillStyle = barva(s, l.barva);
      c.textAlign = l.kotva;
      c.fillText(l.text, l.x, l.y);
    }
    c.globalAlpha = 1;
    c.textAlign = 'center';
    c.font = `600 ${pismoMapy(celaObloha ? 15 : 14)}px ${pismo}`;
    for (const [t, a, p] of strany) {
      c.fillStyle = barva(s, a === 180 ? '--zlato' : '--popis');
      c.fillText(t, ...p);
    }
    c.restore();

    if (celaObloha) {
      c.strokeStyle = barva(s, '--nauticky');
      c.lineWidth = 1.3;
      c.beginPath();
      c.arc(stred, stred, R, 0, 2 * Math.PI);
      c.stroke();
    }
    if (chybaDat) {
      c.font = `13px ${pismo}`;
      c.fillStyle = barva(s, '--popis');
      c.fillText('Hvězdy se nepodařilo načíst.', stred, stred);
    }

    // ovládání a popis pro čtečku; na celé obloze tah posouvá stránku, ve výřezu mapu
    platno.style.touchAction = celaObloha ? 'pan-y' : 'none';
    celaB.hidden = vybraneB.hidden = celaObloha;
    vybraneB.hidden ||= Boolean(telefon);
    namiritB.setAttribute('aria-pressed', Boolean(telefon));
    doladitB.hidden = !telefon || !stav.polohy[stav.vybrane] || stav.polohy[stav.vybrane].alt < 0;
    const souhvezdi = stavSouhvezdi();
    if (ikonaCarStav !== souhvezdi) {
      caryB.innerHTML = ikonaCar(souhvezdi);
      caryB.setAttribute('aria-label', SOUHVEZDI[souhvezdi]);
      caryB.title = SOUHVEZDI[souhvezdi];
      ikonaCarStav = souhvezdi;
    }
    mensiB.disabled = celaObloha;
    vetsiB.disabled = pohled.pole <= POLE[0];
    poleT.textContent = celaObloha ? '' : `${Math.round(pole)}°`;
    const smer = vyskaAzimut(zVyskyAzimutu(alt, az));
    const kde = celaObloha ? 'celá obloha: uprostřed zenit, sever nahoře, východ vlevo, jih dole'
      : `výřez ${Math.round(pole)}° směrem ${STRANY[Math.round(smer.az / 45) % 8][0]}, výška ${Math.round(alt)}°`;
    platno.setAttribute('aria-label', `Mapa oblohy, ${kde}. Vybráno: ${stav.nazvy(stav.vybrane)}${v && v.alt < 0 ? ', pod obzorem' : ''}.`);
  }

  /** Přiblíží (f < 1) nebo oddálí; z celé oblohy začne výřezem na vybrané, nebo na jih. */
  function priblizit(f) {
    if (cela()) {
      if (f > 1) return;
      const v = posledni?.polohy[posledni.vybrane];
      pohled = v && v.alt > 0 ? { alt: omez(v.alt, 0, 90), az: v.az, pole: 120 } : { alt: 35, az: 180, pole: 120 };
    } else {
      pohled = { ...pohled, pole: omez(pohled.pole * f, POLE[0], POLE[1]) };
    }
    prekresli();
  }

  function naVybrane() {
    const v = posledni?.polohy[posledni.vybrane];
    if (!v) return;
    pohled = { ...pohled, alt: omez(v.alt, -10, 90), az: v.az, pole: cela() ? 60 : pohled.pole };
    prekresli();
  }

  // tah posouvá výřez, dva prsty přibližují; na celé obloze tah posouvá stránku
  const prsty = new Map();
  let zacatek = null, potahnuto = false;
  // podržení prstu na místě dočasně schová všechno kromě hvězd a těles, jako pohled do okuláru bez kresby
  let casovacNahledu = null;
  const zrusDrzeni = () => { clearTimeout(casovacNahledu); casovacNahledu = null; };
  platno.addEventListener('contextmenu', (e) => e.preventDefault());   // dlouhý stisk na Androidu nemá otevřít nabídku
  platno.addEventListener('pointerdown', (e) => {
    prsty.set(e.pointerId, [e.clientX, e.clientY]);
    if (prsty.size === 1) potahnuto = false;
    zrusDrzeni();
    if (prsty.size === 1) casovacNahledu = setTimeout(() => { nahled = true; potahnuto = true; prekresli(); }, DRZENI);
    zacatek = { pohled: { ...pohled }, prsty: new Map(prsty) };
    if (!cela() || prsty.size === 2) try { platno.setPointerCapture(e.pointerId); } catch { /* prst už zmizel */ }
  });
  platno.addEventListener('pointermove', (e) => {
    if (!prsty.has(e.pointerId) || !zacatek) return;
    prsty.set(e.pointerId, [e.clientX, e.clientY]);
    const d = velikost();
    if (prsty.size >= 2 && zacatek.prsty.size >= 2) {
      const [a, b] = [...prsty.values()], [a0, b0] = [...zacatek.prsty.values()];
      const f = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) / Math.max(10, Math.hypot(b[0] - a[0], b[1] - a[1]));
      const zp = zacatek.pohled.pole >= POLE[1] ? { alt: 90, az: 180, pole: 180 } : zacatek.pohled;
      pohled = { ...zp, pole: omez(zp.pole * f, POLE[0], POLE[1]) };
      potahnuto = true;
      zrusDrzeni();
      prekresli();
      return;
    }
    if (cela() || telefon || zacatek.prsty.size !== 1) return;   // při míření telefonem směr určuje telefon
    const [x0, y0] = zacatek.prsty.values().next().value;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!potahnuto && Math.hypot(dx, dy) < POHYB) return;
    if (!nahled) zrusDrzeni();
    potahnuto = true;
    const k = d / 2 / (2 * Math.tan(zacatek.pohled.pole / 4 * RAD));   // px na radián ve středu
    pohled = {
      ...zacatek.pohled,
      az: ((zacatek.pohled.az - dx / k / RAD / Math.max(0.2, Math.cos(zacatek.pohled.alt * RAD))) % 360 + 360) % 360,
      alt: omez(zacatek.pohled.alt + dy / k / RAD, -20, 90),
    };
    prekresli();
  });
  const konec = (e) => {
    prsty.delete(e.pointerId);
    zrusDrzeni();
    if (nahled && !prsty.size) { nahled = false; prekresli(); }   // po puštění zase všechno; klepnutí se nepočítá (potahnuto)
    // po zvednutí jednoho ze dvou prstů pokračuje tah od nové polohy
    zacatek = prsty.size ? { pohled: { ...pohled }, prsty: new Map(prsty) } : null;
  };
  platno.addEventListener('pointerup', konec);
  platno.addEventListener('pointercancel', konec);
  platno.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (cela() && e.deltaY > 0) return;
    if (cela()) { priblizit(1 / KROK); return; }
    pohled = { ...pohled, pole: omez(pohled.pole * Math.exp(e.deltaY * 0.0015), POLE[0], POLE[1]) };
    prekresli();
  }, { passive: false });

  platno.addEventListener('click', (e) => {
    if (potahnuto) { potahnuto = false; return; }
    // plátno může CSS zmenšit (max-width), zásahy jsou v jeho vlastních px
    const r = platno.getBoundingClientRect(), m = platno.clientWidth ? platno.width / (devicePixelRatio || 1) / r.width : 1;
    const x = (e.clientX - r.left) * m, y = (e.clientY - r.top) * m;
    let nej = null, vzd = DOSAH;
    for (const z of zasahy) {
      const dd = Math.hypot(z.x - x, z.y - y) * z.vaha;
      if (dd < vzd) { vzd = dd; nej = z; }
    }
    if (nej) {
      klepnuta = null;
      const dvojite = minuleKlepnuti?.k === nej.k && e.timeStamp - minuleKlepnuti.cas < 450;
      minuleKlepnuti = dvojite ? null : { k: nej.k, cas: e.timeStamp };
      if (dvojite && ZBLIZKA.includes(nej.k)) zblizka(nej.k); else vyber(nej.k);
      return;
    }
    const h = hledejHvezdu(x, y);
    klepnuta = h && !(klepnuta && h.k === klepnuta.k && h.i === klepnuta.i) ? h : null;   // druhé klepnutí popis schová
    prekresli();
  });
  addEventListener('resize', () => prekresli());   // šířka okna mění velikost mapy
  // noční režim mění barvy v CSS, plátno je musí nakreslit znovu
  new MutationObserver(() => prekresli()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-rezim'] });

  return { kresli, naVybrane, celaObloha: cela, obloha: () => volby.obloha };
}

/** „α Sco, 0,9 mag“; hvězda bez označení jen s jasností. */
function popisHvezdy(k, i) {
  const mag = k.mag[i].toFixed(1).replace('.', ',').replace('-', '−');
  const oznaceni = k.bayer.get(i);
  return oznaceni ? `${oznaceni}, ${mag} mag` : `hvězda ${mag} mag`;
}

/** Kružnice nebo přímka z kruzniceVysky. */
const ZARE = [0.7, 1.5, 2.5, 3.5, 5, 7, 9.5].map((h) => [[0, h], [360, h]]);   // pásy záře nad obzorem

/** Tři vrstvy krajiny od nejvzdálenější (nejsvětlejší, jako v oparu) po nejbližší tmavou. */
function kresliKrajinu(c, s, promitni, stred, d) {
  krajina().forEach((profil, i) => {
    c.fillStyle = barva(s, `--krajina-${i + 1}`);
    silueta(c, promitni, stred, d, profil);
  });
}

/** Vyplní plochu mezi obzorem a profilem [[azimut, výška], …]; úseky za zády (bez průmětu) vynechá. */
function silueta(c, promitni, stred, d, profil, dole = -0.02) {
  c.beginPath();
  let horni = [], dolni = [], posledni = null;
  const uzavri = () => {
    if (posledni) {   // dolní okraj i pod posledním bodem, jinak se úsek uzavře šikmo
      const z = promitni(zVyskyAzimutu(dole, posledni));
      if (z) dolni.push([stred + z[0], stred + z[1]]);
    }
    if (horni.length > 1) {
      horni.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      for (let i = dolni.length - 1; i >= 0; i--) c.lineTo(dolni[i][0], dolni[i][1]);
      c.closePath();
    }
    horni = []; dolni = []; posledni = null;
  };
  // řídký profil (pásy záře) se zahustí po stupni, dolní okraj stačí po stupni
  const body = profil.length > 2 ? profil : Array.from({ length: 361 }, (_, i) => [i, profil[0][1]]);
  let dalsiDolni = -1;
  for (const [az, h] of body) {
    const t = promitni(zVyskyAzimutu(h, az));
    const p = t && [stred + t[0], stred + t[1]];
    const pred = horni[horni.length - 1];
    if (!p || (pred && Math.hypot(p[0] - pred[0], p[1] - pred[1]) > d)) uzavri();
    if (!p) continue;
    if (!horni.length || az >= dalsiDolni) {
      const z = promitni(zVyskyAzimutu(dole, az));
      if (!z) { uzavri(); continue; }
      dolni.push([stred + z[0], stred + z[1]]);
      dalsiDolni = az + 1;
      posledni = null;
    } else posledni = az;
    horni.push(p);
  }
  uzavri();
  c.fill();
}

function kruznice(c, k, stred, d) {
  if (!k) return;
  c.beginPath();
  if (k.primka) {
    const [a, b] = k.primka, u = [b[0] - a[0], b[1] - a[1]], n = Math.hypot(...u) || 1, f = 4 * d / n;
    c.moveTo(stred + a[0] - u[0] * f, stred + a[1] - u[1] * f);
    c.lineTo(stred + a[0] + u[0] * f, stred + a[1] + u[1] * f);
  } else c.arc(stred + k.x, stred + k.y, k.r, 0, 2 * Math.PI);
  c.stroke();
}

/** Šipka na okraji výřezu ke vybranému tělesu, které je mimo výřez nebo pod obzorem. */
function sipka(c, s, promitni, cil, stred, d, nazev, pismo, obsazeno) {
  const p = promitni(cil);
  let smer;
  if (p) smer = p;
  else {
    // za zády: směr podle průmětu na rovinu displeje, obrácený, aby šipka vedla kratší cestou
    const q = promitni([cil[0] * -1, cil[1] * -1, cil[2] * -1]);
    smer = q ? [-q[0], -q[1]] : [0, -1];
  }
  const delka = Math.hypot(...smer) || 1, u = [smer[0] / delka, smer[1] / delka];
  const t = Math.min(Math.abs((d / 2 - 26) / (u[0] || 1e-9)), Math.abs((d / 2 - 26) / (u[1] || 1e-9)));
  const x = stred + u[0] * t, y = stred + u[1] * t, uhel = Math.atan2(u[1], u[0]);
  c.save();
  c.translate(x, y);
  c.rotate(uhel);
  c.fillStyle = barva(s, '--zlato');
  c.beginPath();
  c.moveTo(14, 0);
  c.lineTo(-4, -8);
  c.lineTo(-4, 8);
  c.closePath();
  c.fill();
  c.restore();
  c.font = `600 13px ${pismo}`;
  c.fillStyle = barva(s, '--zlato');
  c.textAlign = x > stred ? 'right' : 'left';
  const tx = x + (x > stred ? -18 : 18), ty = y + (y > stred ? -16 : 16);
  c.fillText(nazev, tx, ty);
  obsazeno.push([Math.min(tx, x) - 80, ty - 9, Math.max(tx, x) + 80, ty + 9]);
  c.textAlign = 'center';
}

/** Kotouč Měsíce o poloměru r px: neosvětlená část jen slabě, osvětlená k úhlu smer (radiány na plátně). */
function diskMesice(c, s, [x, y], r, osvetleni, smer) {
  const b = r * (1 - 2 * osvetleni);   // poloosa terminátoru; kladná = srpek, záporná = víc než půl
  c.save();
  c.translate(x, y);
  c.rotate(smer);
  c.fillStyle = barva(s, BARVY.moon);
  c.globalAlpha = 0.18;
  c.beginPath();
  c.arc(0, 0, r, 0, 2 * Math.PI);
  c.fill();
  c.globalAlpha = 1;
  c.beginPath();
  c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  c.ellipse(0, 0, Math.abs(b), r, 0, Math.PI / 2, b > 0 ? -Math.PI / 2 : 1.5 * Math.PI, b > 0);
  c.fill();
  c.restore();
}

/** Astronomický symbol na plátně, stejný tah jako v SVG. */
function symbol(c, s, k, [x, y], meritko, tah) {
  const cesta = new Path2D(tahSymbolu(k));
  c.save();
  c.translate(x, y);
  c.scale(meritko, meritko);
  c.lineWidth = tah / meritko;
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = barva(s, BARVY[k]);
  if (plnySymbol(k)) { c.fillStyle = barva(s, BARVY.moon); c.fill(cesta); }
  c.stroke(cesta);
  c.restore();
}
