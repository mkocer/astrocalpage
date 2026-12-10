// Pohled Skyview: mapa celé oblohy na plátně (canvas). Hvězdy, čáry a názvy souhvězdí, objekty, Slunce, Měsíc a planety.
// Čas, místo a vybrané těleso dodává dnes.js; klepnutí vybere těleso, objekt nebo souhvězdí.

import { hvezdy6, caryHvezd } from '../data.js';
import { RAD } from '../jadro/efemerida.js';
import { katalog, naDatum, caryZeSouboru, caryNaDatum, obzorovy, promitani, polomerHvezdy, mezPole, zVyskyAzimutu } from '../jadro/hvezdy.js';
import { tahSymbolu, BARVY } from '../kresba/symboly.js';

const NEJVETSI = 560;       // px, větší kruh by se na počítači nevešel s pásem
const DOSAH = 22;           // px, jak daleko od středu klepnutí se těleso ještě vybere
const POPSANE = 1.6;        // mag, pojmenované hvězdy jasnější než tohle mají jméno, když se vejde
const OBJEKTY_DO = 6;       // mag, slabší deep-sky objekty se na celé obloze nekreslí
const SVETOVE_STRANY = [['S', 0], ['V', 90], ['J', 180], ['Z', 270]];

const css = () => getComputedStyle(document.documentElement);
/** Barva z proměnné CSS; BARVY mají tvar var(--t-…). */
const barva = (s, v) => s.getPropertyValue(v.startsWith('var(') ? v.slice(4, -1) : v).trim();

export function skyview(obal, vyber) {
  const platno = document.createElement('canvas');
  platno.setAttribute('role', 'img');
  obal.replaceChildren(platno);

  let kat = null, cary = null, nacitani = null, chybaDat = false;
  let rokDat = null, hvezdyRoku = null, caryRoku = null;
  let posledni = null, zasahy = [];

  function nacti() {
    nacitani ??= Promise.all([hvezdy6(), caryHvezd()]).then(([h, c]) => {
      kat = katalog(h);
      cary = caryZeSouboru(c);
      if (posledni) kresli(posledni);
    }).catch((e) => { console.error(e); chybaDat = true; nacitani = null; if (posledni) kresli(posledni); });
  }

  function proRok(rok) {
    if (rokDat === rok) return;
    const m = kat.matice[rok];
    hvezdyRoku = naDatum(kat, m);
    caryRoku = caryNaDatum(cary, m);
    rokDat = rok;
  }

  /** stav: {misto, hvezdnyCas, rok, polohy, nazvy, vybrane, objekty, vybranyObjekt, den} */
  function kresli(stav) {
    posledni = stav;
    const sirka = Math.min(obal.clientWidth, NEJVETSI);
    if (!sirka) return;
    if (!kat && !chybaDat) nacti();
    const dpr = devicePixelRatio || 1, d = sirka;
    if (platno.width !== Math.round(d * dpr)) {
      platno.width = Math.round(d * dpr);
      platno.height = Math.round(d * dpr);
      platno.style.width = platno.style.height = `${d}px`;
    }
    const c = platno.getContext('2d'), s = css();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, d, d);
    const R = d / 2 - 2, stred = d / 2;
    const pole = 180, mez = mezPole(pole);
    const promitni = promitani({ alt: 90, az: 180, pole, sirka: 2 * R });
    const obz = obzorovy(stav.misto, stav.hvezdnyCas);
    const bod = (v) => { const p = promitni(v); return p && [stred + p[0], stred + p[1]]; };
    const pismo = getComputedStyle(document.body).fontFamily;
    zasahy = [];

    // obloha
    c.save();
    c.beginPath();
    c.arc(stred, stred, R, 0, 2 * Math.PI);
    c.fillStyle = barva(s, '--hlubina');
    c.fill();
    c.clip();

    // kružnice výšky 30° a 60°
    c.strokeStyle = barva(s, '--radek');
    c.lineWidth = 1;
    for (const h of [30, 60]) {
      c.beginPath();
      c.arc(stred, stred, 2 * promitni.meritko * Math.tan((90 - h) / 2 * RAD), 0, 2 * Math.PI);
      c.stroke();
    }

    if (kat) {
      proRok(stav.rok);
      // čáry souhvězdí
      c.strokeStyle = barva(s, '--astronomicky');
      c.lineWidth = 1;
      c.beginPath();
      for (const lomene of Object.values(caryRoku)) for (const l of lomene) {
        let pred = null;
        for (const v of l) {
          const o = obz(...v), p = o[2] > -0.3 ? bod(o) : null;
          if (p && pred) c.lineTo(...p); else if (p) c.moveTo(...p);
          pred = p;
        }
      }
      c.stroke();

      // hvězdy od nejjasnější po mez
      c.fillStyle = barva(s, '--t-star');
      for (let i = 0; i < kat.n && kat.mag[i] <= mez; i++) {
        const o = obz(hvezdyRoku[3 * i], hvezdyRoku[3 * i + 1], hvezdyRoku[3 * i + 2]);
        if (o[2] < 0) continue;
        const p = bod(o);
        c.globalAlpha = Math.min(1, 0.45 + 0.3 * (mez - kat.mag[i]));
        c.beginPath();
        c.arc(p[0], p[1], polomerHvezdy(kat.mag[i], mez), 0, 2 * Math.PI);
        c.fill();
      }
      c.globalAlpha = 1;
    }

    // souhvězdí, objekty a pojmenované hvězdy z objekty.json (polohy k datu)
    const nadObzorem = (o) => {
      const [ra, dec] = o.pos[stav.rok], a = ra * RAD, dd = dec * RAD;
      const v = obz(Math.cos(dd) * Math.cos(a), Math.cos(dd) * Math.sin(a), Math.sin(dd));
      return v[2] >= 0 ? bod(v) : null;
    };
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const popisky = [];
    for (const o of stav.objekty) {
      const p = nadObzorem(o);
      if (!p) continue;
      if (o.druh === 'constellation') {
        popisky.push({ text: o.nazev, x: p[0], y: p[1], kotva: 'center', barva: BARVY.constellation, alfa: 0.75, poradi: 3 });
        zasahy.push({ k: o.klic, x: p[0], y: p[1], vaha: 1.5 });
      } else if (o.druh === 'star') {
        if (o.mag <= POPSANE) popisky.push({ text: o.nazev, x: p[0] + 5, y: p[1], kotva: 'left', barva: '--popis', alfa: 1, poradi: 2 + o.mag / 10 });
        zasahy.push({ k: o.klic, x: p[0], y: p[1], vaha: 1 });
      } else if (o.mag <= OBJEKTY_DO || o.klic === stav.vybrane) {
        symbol(c, s, o.druh, p, 0.45, 1.3);
        zasahy.push({ k: o.klic, x: p[0], y: p[1], vaha: 1 });
      }
    }

    // Slunce, Měsíc, planety a vybraná kometa
    const obsazeno = [];
    for (const [k, p0] of Object.entries(stav.polohy)) {
      if (p0.alt < 0) continue;
      const p = bod(zVyskyAzimutu(p0.alt, p0.az)), druh = stav.druhy[k] ?? k;
      if (druh !== k && druh !== 'comet') continue;   // objekty už jsou nakreslené
      symbol(c, s, druh, p, k === 'sun' || k === 'moon' ? 0.75 : 0.6, 1.6);
      zasahy.push({ k, x: p[0], y: p[1], vaha: 0.8 });
      obsazeno.push([p[0] - 8, p[1] - 8, p[0] + 8, p[1] + 8]);
    }

    // vybrané má jméno vždy, ostatní popisky jen tam, kde se nepřekrývají
    const v = stav.polohy[stav.vybrane];
    if (v && v.alt >= 0) {
      const p = bod(zVyskyAzimutu(v.alt, v.az));
      c.strokeStyle = barva(s, '--zlato');
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(p[0], p[1], 12, 0, 2 * Math.PI);
      c.stroke();
      const vpravo = p[0] > d - 90;
      popisky.push({ text: stav.nazvy(stav.vybrane), x: p[0] + (vpravo ? -16 : 16), y: p[1], kotva: vpravo ? 'right' : 'left', barva: '--zlato', alfa: 1, poradi: 0, tucne: true });
      obsazeno.push([p[0] - 12, p[1] - 12, p[0] + 12, p[1] + 12]);
    }
    for (const [, az] of SVETOVE_STRANY) {
      const [x, y] = bod(zVyskyAzimutu(4, az));
      obsazeno.push([x - 9, y - 10, x + 9, y + 10]);
    }
    popisky.sort((a, b) => a.poradi - b.poradi);
    for (const l of popisky) {
      c.font = `${l.tucne ? '600 13px' : '11px'} ${pismo}`;
      const w = c.measureText(l.text).width, x0 = l.kotva === 'left' ? l.x : l.kotva === 'right' ? l.x - w : l.x - w / 2;
      const box = [x0 - 2, l.y - 7, x0 + w + 2, l.y + 7];
      const venku = [box[0], box[2]].some((x) => Math.hypot(x - stred, l.y - stred) > R - 2);
      if (l.poradi > 0 && (venku || obsazeno.some((o) => box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3]))) continue;
      obsazeno.push(box);
      c.globalAlpha = l.alfa;
      c.fillStyle = barva(s, l.barva);
      c.textAlign = l.kotva;
      c.fillText(l.text, l.x, l.y);
    }
    c.globalAlpha = 1;
    c.textAlign = 'center';
    c.restore();

    // obzor a světové strany
    c.strokeStyle = barva(s, '--nauticky');
    c.lineWidth = 1.3;
    c.beginPath();
    c.arc(stred, stred, R, 0, 2 * Math.PI);
    c.stroke();
    c.font = `600 15px ${pismo}`;
    for (const [t, az] of SVETOVE_STRANY) {
      const p = bod(zVyskyAzimutu(4, az));
      c.fillStyle = barva(s, az === 180 ? '--zlato' : '--popis');
      c.fillText(t, ...p);
    }
    if (chybaDat) {
      c.font = `13px ${pismo}`;
      c.fillStyle = barva(s, '--popis');
      c.fillText('Hvězdy se nepodařilo načíst.', stred, stred);
    }
    platno.setAttribute('aria-label', `Mapa celé oblohy: uprostřed zenit, sever nahoře, východ vlevo, jih dole. Vybráno: ${stav.nazvy(stav.vybrane)}${v && v.alt < 0 ? ', pod obzorem' : ''}.`);
  }

  platno.addEventListener('click', (e) => {
    const r = platno.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let nej = null, vzd = DOSAH;
    for (const z of zasahy) {
      const dd = Math.hypot(z.x - x, z.y - y) * z.vaha;
      if (dd < vzd) { vzd = dd; nej = z; }
    }
    if (nej) vyber(nej.k);
  });
  // noční režim mění barvy v CSS, plátno je musí nakreslit znovu
  new MutationObserver(() => { if (posledni) kresli(posledni); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-rezim'] });

  return { kresli };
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
  if (k === 'moon') { c.fillStyle = barva(s, BARVY.moon); c.fill(cesta); }
  c.stroke(cesta);
  c.restore();
}
