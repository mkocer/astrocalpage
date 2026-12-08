// Tah po pásu. Poloha prstu určuje čas; když prst zůstane na kraji, ujíždí pod ním pás do vedlejšího dne.
// Polohy jsou v délkách pásu: den na pásu je 0 až 1, posun říká, o kolik je pás posunutý (0 = od poledne do poledne).

const KRAJ = 10;             // px od konce pásu
const PODRZENI = 500;        // ms na kraji, než se pás rozjede
const HODINA = 1 / 24000;    // pásu za ms, tedy hodina za vteřinu
const RYCHLOST = 2, NEJVYS = 6;   // hodin za vteřinu na začátku a po zrychlení
const ROVNOMERNE = 3000;     // ms, než pás začne zrychlovat, každou vteřinu o hodinu za vteřinu
const DOJEZD = 250;          // ms

/**
 * nastav(podil, posun) nastaví čas v zobrazeném dni, posunuto(posun) jen překreslí posunutý pás,
 * priprav(smer) spočítá vedlejší den dopředu a vedle(smer) na něj přejde, nebo vrátí false, když není.
 */
export function tahPasu(pas, { nastav, posunuto, priprav, vedle }) {
  let posun = 0, podil = 0, prst = null, kraj = 0, jede = false, snimek = 0;

  function ukaz() {
    const smer = Math.sign(posun + podil - Math.max(0, Math.min(1, posun + podil)));
    if (smer) posun = vedle(smer) ? posun - smer : (smer > 0 ? 1 : 0) - podil;
    nastav(posun + podil, posun);
  }

  function ujizdej() {
    const zacatek = performance.now() + PODRZENI;
    let minule = zacatek;
    const krok = (t) => {
      snimek = requestAnimationFrame(krok);
      if (t <= zacatek) return;
      // za jízdy je ukazatel přesně na konci pásu, aby bylo vidět vždy jen den, ze kterého se jede, a ten nový
      jede = true;
      podil = kraj > 0 ? 1 : 0;
      const rychlost = Math.min(NEJVYS, RYCHLOST + Math.max(0, t - zacatek - ROVNOMERNE) / 1000);
      posun += kraj * rychlost * HODINA * Math.min(100, t - minule);
      minule = t;
      ukaz();
    };
    snimek = requestAnimationFrame(krok);
  }

  function podlePrstu(e) {
    const r = pas.getBoundingClientRect(), x = e.clientX - r.left;
    const novy = x <= KRAJ ? -1 : x >= r.width - KRAJ ? 1 : 0;
    if (novy !== kraj) {
      kraj = novy;
      jede = false;
      cancelAnimationFrame(snimek);
      if (kraj) { priprav(kraj); ujizdej(); }
    }
    if (jede) return;
    podil = Math.max(0, Math.min(1, x / r.width));
    ukaz();
  }

  /** Pás hned zpátky od poledne do poledne a konec tahu. */
  function urovnej() {
    cancelAnimationFrame(snimek);
    prst = null;
    kraj = posun = 0;
    jede = false;
    posunuto(0);
  }

  /** Po zvednutí prstu dojede pás na místo, čas se nemění. */
  function dojed() {
    if (!posun || matchMedia('(prefers-reduced-motion: reduce)').matches) { urovnej(); return; }
    cancelAnimationFrame(snimek);
    prst = null;
    kraj = 0;
    jede = false;
    const z = posun, zacatek = performance.now();
    const krok = (t) => {
      const zbyva = 1 - Math.max(0, t - zacatek) / DOJEZD;
      if (zbyva <= 0) { urovnej(); return; }
      posun = z * zbyva ** 2;
      posunuto(posun);
      snimek = requestAnimationFrame(krok);
    };
    snimek = requestAnimationFrame(krok);
  }

  pas.addEventListener('pointerdown', (e) => {
    if (e.button || prst !== null) return;
    urovnej();
    prst = e.pointerId;
    pas.setPointerCapture(prst);
    podlePrstu(e);
  });
  pas.addEventListener('pointermove', (e) => { if (e.pointerId === prst) podlePrstu(e); });
  for (const u of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pas.addEventListener(u, (e) => { if (e.pointerId === prst) dojed(); });
  }
  return { urovnej };
}
