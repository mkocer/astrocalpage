// Okénko „Zblízka“: planeta jako v dalekohledu. Venuše a Mars ve fázi, Jupiter s pásy a Galileovými měsíci,
// Saturn s prstenci a měsíci. Nahoře zenit jako na obloze, nebo obraz převrácený jako v hvězdářském dalekohledu.

import { RAD } from '../jadro/efemerida.js';
import { fyzika, PLANETY } from '../jadro/planety.js';
import { mesicePlanety } from '../jadro/mesice.js';
import { naHodinach } from '../jadro/cas.js';
import { magnituda } from '../jadro/popis.js';

export const ZBLIZKA = Object.keys(PLANETY);
const KLIC = 'astrocal-zblizka-prevraceno';
const NEJVETSI = 420;
// výchozí výřez: kolik šířky obrázku zabere kotouč (u Saturnu prstence)
const PODIL = { venus: 0.5, mars: 0.5, jupiter: 0.42, saturn: 0.84 };

// barvy kotoučů podle planetografické šířky (°) a prstenců; v červeném režimu jen jas v červené
const ZONA = {
  venus: () => [255, 241, 216],   // B−V 0,82 jako hvězdy třídy K0, oko ji ale vidí skoro bílou
  mars: (b) => (Math.abs(b) > 78 ? [244, 241, 234] : [201, 103, 63]),
  jupiter: (b) => (b > 55 || b < -55 ? [184, 158, 124] : (b > 6 && b < 17) || (b < -7 && b > -19) ? [176, 134, 92]
    : (b > 23 && b < 29) || (b < -26 && b > -32) ? [205, 178, 140] : [234, 220, 188]),
  saturn: (b) => (b > 55 || b < -55 ? [190, 165, 118] : Math.abs(b) > 16 && Math.abs(b) < 24 ? [206, 180, 128] : [230, 210, 160]),
};
// prstence Saturnu: km od středu od–do, barva, krytí (C, B, A; mezi B a A Cassiniho dělení)
// ztmavení k okraji: Venuše skoro žádné (husté mraky), plynní obři výrazné
const OKRAJ = { venus: 0.12, mars: 0.3, jupiter: 0.38, saturn: 0.38 };
const PRSTENCE = [[74658, 92000, [142, 126, 96], 0.35], [92000, 117580, [226, 210, 172], 1], [122170, 136775, [205, 190, 152], 0.85]];

const skalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vektorovy = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const jednotkovy = (v) => { const d = Math.hypot(...v); return v.map((x) => x / d); };
const cislo = (x, mist = 1) => x.toFixed(mist).replace('.', ',').replace('-', '−');

/** Jméno k tečce tam, kde nepřekryje jiné: pod ní, nad ní, nebo o řádek dál. */
function popisek(c, text, x, y, obsazeno, sirka) {
  const w = c.measureText(text).width, x0 = Math.max(2, Math.min(sirka - w - 2, x - w / 2));
  for (const dy of [14, -8, 26, -20, 38]) {
    const box = [x0 - 2, y + dy - 10, x0 + w + 2, y + dy + 2];
    if (obsazeno.some((o) => box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3])) continue;
    obsazeno.push(box);
    c.textAlign = 'left';
    c.fillText(text, x0, y + dy);
    return;
  }
}

/** Okénko nad <dialog id="okno-zblizka">; stav() vrací {efem, misto (pozorovatel), cas, tz, nazvy}. */
export function zblizka(stav) {
  const $ = (id) => document.getElementById(id);
  const okno = $('okno-zblizka'), platno = $('zblizka-platno'), prehled = $('zblizka-prehled');
  let planeta = null, posun = 0, meritko = 1, prevraceno = localStorage.getItem(KLIC) === '1', nyni = null;

  const tlacitka = { 'zblizka-zpet-h': -3600, 'zblizka-zpet': -600, 'zblizka-dal': 600, 'zblizka-dal-h': 3600 };
  for (const [id, s] of Object.entries(tlacitka)) $(id).addEventListener('click', () => { posun += s; kresli(); });
  $('zblizka-ted').addEventListener('click', () => { posun = 0; kresli(); });
  $('zblizka-mensi').addEventListener('click', () => { meritko = Math.max(0.25, meritko / 2); kresli(); });
  $('zblizka-vetsi').addEventListener('click', () => { meritko = Math.min(16, meritko * 2); kresli(); });
  $('zblizka-prevratit').addEventListener('click', () => {
    prevraceno = !prevraceno;
    localStorage.setItem(KLIC, prevraceno ? '1' : '0');
    kresli();
  });
  $('zavrit-zblizka').addEventListener('click', () => okno.close());
  new MutationObserver(() => okno.open && kresli()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-rezim'] });

  function otevri(k) {
    planeta = k;
    posun = 0;
    meritko = 1;
    nyni = stav();
    okno.showModal();
    kresli();
  }

  function kresli() {
    const { efem, misto, cas: cas0, tz, nazvy } = nyni, cas = cas0 + posun;
    $('nadpis-zblizka').textContent = `${nazvy(planeta)} zblízka`;
    $('zblizka-prevratit').setAttribute('aria-pressed', prevraceno);
    $('zblizka-ted').disabled = posun === 0;
    let v, slunce, zenit;
    try {
      const l = efem.hvezdnyCas(cas) * 15 * RAD + misto.lon;
      v = efem.vektor(misto, planeta, cas, Math.cos(l), Math.sin(l));
      slunce = efem.geocentricky('sun', cas);
      zenit = [Math.cos(misto.lat) * Math.cos(l), Math.cos(misto.lat) * Math.sin(l), Math.sin(misto.lat)];
    } catch {
      $('zblizka-udaje').textContent = 'Pro tento čas nejsou data. Vraťte čas zpět.';
      return;
    }
    const f = fyzika(planeta, v, slunce, cas), vzd = Math.hypot(...v), u = v.map((x) => x / vzd);
    // osy obrazu: nahoru k zenitu, doprava (při pohledu na planetu); převrácený obraz obojí obrátí
    const nahoru = jednotkovy(zenit.map((x, i) => x - skalar(zenit, u) * u[i])), doprava = vektorovy(u, nahoru);
    const znam = prevraceno ? -1 : 1;
    const naObraz = (w) => [znam * skalar(w, doprava), -znam * skalar(w, nahoru)];   // radiány na plátně (y dolů)
    const mesice = mesicePlanety(planeta, cas, v).map((m) => {
      const d = Math.hypot(...m.v), smer = m.v.map((x, i) => x / d - u[i]);
      return { ...m, xy: naObraz(smer), dal: d > vzd };
    });

    const s = getComputedStyle(document.documentElement), hlubina = s.getPropertyValue('--hlubina').trim(), popis = s.getPropertyValue('--popis').trim();
    const cervena = s.getPropertyValue('--hvezdy-barevne').trim() === '0';
    const rgb = (b) => (cervena ? [Math.round((b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11)), Math.round((b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11) * 0.19), 0] : b);
    const css = (b, a = 1) => `rgb(${rgb(b).join(' ')} / ${a})`;
    const d = Math.min(NEJVETSI, okno.clientWidth - 32 || NEJVETSI), dpr = devicePixelRatio || 1;
    const r = f.prumer / 2 / 3600 * RAD;   // poloměr kotouče v radiánech
    const naPx = d * PODIL[planeta] / 2 / (r * (planeta === 'saturn' ? PRSTENCE[2][1] / PLANETY.saturn.rov : 1)) * meritko;

    // natočení: pól na obraze (úhel od „nahoru“ po směru hodin), šířka středu kotouče, Slunce
    const [px, py] = naObraz(f.pol), uhel = Math.atan2(px, -py), cu = Math.cos(uhel), su = Math.sin(uhel);
    const otoc = ([x, y]) => [x * cu + y * su, -x * su + y * cu];   // obraz → soustava s pólem nahoru
    const D = f.sirka * RAD, q = 1 - f.zplosteni;
    const [wx, wy] = otoc(naObraz(jednotkovy(slunce.map((x, i) => x - v[i])))), wn = Math.hypot(wx, wy) || 1;
    const i = f.fazovyUhel * RAD, vb = [Math.cos(D), 0, Math.sin(D)], eY = [-Math.sin(D), 0, Math.cos(D)];
    const sb = [0, 1, 2].map((k) => Math.cos(i) * vb[k] + Math.sin(i) * ((wx / wn) * (k === 1 ? 1 : 0) + (-wy / wn) * eY[k]));

    platno.width = platno.height = Math.round(d * dpr);
    platno.style.width = platno.style.height = `${d}px`;
    const c = platno.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = hlubina;
    c.fillRect(0, 0, d, d);
    const R = r * naPx;   // rovníkový poloměr v px

    // prstence v soustavě s pólem nahoru; přední půlka znovu přes planetu
    const prstence = (predni) => {
      if (planeta !== 'saturn') return;
      const sinB = Math.abs(Math.sin(D));
      c.save();
      c.translate(d / 2, d / 2);
      c.rotate(uhel);
      if (predni) { c.beginPath(); c.rect(-2 * d, D > 0 ? 0 : -2 * d, 4 * d, 2 * d); c.clip(); }
      for (const [od, do_, barva, kryti] of PRSTENCE) {
        const a1 = R * od / PLANETY.saturn.rov, a2 = R * do_ / PLANETY.saturn.rov;
        c.beginPath();
        c.ellipse(0, 0, a2, Math.max(0.6, a2 * sinB), 0, 0, 2 * Math.PI);
        c.ellipse(0, 0, a1, Math.max(0.4, a1 * sinB), 0, 0, 2 * Math.PI, true);
        c.fillStyle = css(barva, kryti);
        c.fill('evenodd');
      }
      c.restore();
    };
    prstence(false);

    // kotouč bod po bodu: průsečík paprsku se zploštělým elipsoidem, barva podle šířky, osvětlení a ztmavení k okraji
    const Rd = R * dpr, pul = Math.ceil(Rd) + 2;
    if (pul > 1 && pul < 3000) {
      const pomocne = document.createElement('canvas');
      pomocne.width = pomocne.height = 2 * pul;
      const pc = pomocne.getContext('2d'), obr = pc.createImageData(2 * pul, 2 * pul), data = obr.data;
      const a2 = vb[0] ** 2 + vb[1] ** 2 + (vb[2] / q) ** 2, zona = ZONA[planeta];
      const qn = Math.sqrt(1 - (1 - q * q) * Math.cos(D) ** 2);   // zdánlivé zploštění kotouče
      for (let yy = 0; yy < 2 * pul; yy++) {
        for (let xx = 0; xx < 2 * pul; xx++) {
          const [xr, yr] = otoc([(xx + 0.5 - pul) / Rd, (yy + 0.5 - pul) / Rd]), X = xr, Y = -yr;
          const okraj = (1 - Math.hypot(X, Y / qn)) * Rd;
          if (okraj <= -1) continue;
          const A = [-Math.sin(D) * Y, X, Math.cos(D) * Y];
          const b = 2 * (A[0] * vb[0] + A[1] * vb[1] + A[2] * vb[2] / (q * q)), cc = A[0] ** 2 + A[1] ** 2 + (A[2] / q) ** 2 - 1;
          const disk = Math.max(0, b * b - 4 * a2 * cc), t = (-b + Math.sqrt(disk)) / (2 * a2);
          const P = [A[0] + t * vb[0], A[1] + t * vb[1], A[2] + t * vb[2]];
          const n = jednotkovy([P[0], P[1], P[2] / (q * q)]);
          const mu = Math.max(0, skalar(n, vb)), svit = skalar(n, sb);
          if (svit <= -0.02) continue;
          const jas = Math.min(1, Math.max(0, svit + 0.02) * 1.6) ** 0.5 * (1 - OKRAJ[planeta] + OKRAJ[planeta] * Math.sqrt(mu));
          const [cr, cg, cb] = rgb(zona(Math.asin(Math.max(-1, Math.min(1, n[2]))) / RAD));
          const k = 4 * (yy * 2 * pul + xx);
          data[k] = cr * jas; data[k + 1] = cg * jas; data[k + 2] = cb * jas;
          data[k + 3] = 255 * Math.min(1, Math.max(0, okraj + 1) / 1.5) * Math.min(1, (svit + 0.02) * 20);
        }
      }
      pc.putImageData(obr, 0, 0);
      c.drawImage(pomocne, d / 2 - pul / dpr, d / 2 - pul / dpr, 2 * pul / dpr, 2 * pul / dpr);
    }
    prstence(true);

    // měsíce v obrázku: za planetou schované, před ní s tmavým okrajem
    const pismo = getComputedStyle(document.body).fontFamily, skryte = [], pred = [];
    const tecka = (cx, m, x, y) => {
      cx.beginPath();
      cx.arc(x, y, Math.max(1.6, 3.2 - (m.mag - 4.6) / 3), 0, 2 * Math.PI);
      cx.fillStyle = cervena ? css([255, 255, 255]) : '#F4F1EA';
      cx.fill();
    };
    const naKotouci = (m) => { const [X, Y] = otoc(m.xy); return Math.hypot(X / r, Y / r / q) < 1; };
    c.font = `11px ${pismo}`;
    const obsazeno = [];
    for (const m of mesice) {
      if (naKotouci(m) && m.dal) { skryte.push(m.nazev); continue; }
      if (naKotouci(m)) pred.push(m.nazev);
      const x = d / 2 + m.xy[0] * naPx, y = d / 2 + m.xy[1] * naPx;
      if (x < 0 || x > d || y < 0 || y > d) continue;
      tecka(c, m, x, y);
      if (naKotouci(m)) { c.strokeStyle = hlubina; c.lineWidth = 1; c.stroke(); }
      c.fillStyle = popis;
      c.globalAlpha = 0.9;
      popisek(c, m.nazev, x, y, obsazeno, d);
      c.globalAlpha = 1;
    }
    // měřítko a orientace
    const vterina = naPx * RAD / 3600, delka = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600].find((x) => x * vterina >= d * 0.12) ?? 600;
    c.strokeStyle = c.fillStyle = popis;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(12, d - 14);
    c.lineTo(12 + delka * vterina, d - 14);
    c.stroke();
    c.textAlign = 'left';
    c.fillText(delka >= 60 ? `${delka / 60}′` : `${delka}″`, 12, d - 22);
    c.textAlign = 'right';
    c.fillText(prevraceno ? 'převráceno, zenit dole' : 'nahoře zenit', d - 10, d - 14);

    // přehled měsíců: rovník planety vodorovně (pootočený co nejméně, ať strany sedí s obrázkem), všechny měsíce v pruhu
    prehled.hidden = !mesice.length;
    if (mesice.length) {
      const up = uhel > Math.PI / 2 ? uhel - Math.PI : uhel < -Math.PI / 2 ? uhel + Math.PI : uhel, cp = Math.cos(up), sp = Math.sin(up);
      const body = mesice.map((m) => ({ m, p: [m.xy[0] * cp + m.xy[1] * sp, -m.xy[0] * sp + m.xy[1] * cp] }));
      const sirka = Math.max(r * 2.5, ...body.filter(({ m }) => m.klic !== 'iapetus').map(({ p }) => Math.abs(p[0])));
      const k = (d / 2 - 30) / sirka, vyska = Math.round(Math.min(150, Math.max(64, 2 * Math.max(...body.map(({ p }) => Math.abs(p[1]))) * k + 46)));
      prehled.width = Math.round(d * dpr);
      prehled.height = Math.round(vyska * dpr);
      prehled.style.width = `${d}px`;
      prehled.style.height = `${vyska}px`;
      const h = prehled.getContext('2d');
      h.setTransform(dpr, 0, 0, dpr, 0, 0);
      h.fillStyle = hlubina;
      h.fillRect(0, 0, d, vyska);
      const sx = d / 2, sy = vyska / 2;
      if (planeta === 'saturn') {
        h.strokeStyle = css(PRSTENCE[1][2], 0.9);
        h.lineWidth = 1.2;
        h.beginPath();
        h.ellipse(sx, sy, Math.max(3, r * k * 2.27), Math.max(0.8, r * k * 2.27 * Math.abs(Math.sin(D))), 0, 0, 2 * Math.PI);
        h.stroke();
      }
      // malý kotouček; u Jupiteru dva tmavé pásy jako „hamburger“, podle nich se pozná rovník
      const rx = Math.max(planeta === 'jupiter' ? 8 : 2.5, r * k), ry = rx * q;   // Jupiter aspoň 8 px, ať jsou pásy vidět
      h.save();
      h.fillStyle = css(ZONA[planeta](0));
      h.beginPath();
      h.ellipse(sx, sy, rx, ry, 0, 0, 2 * Math.PI);
      h.fill();
      h.clip();
      h.fillStyle = css(ZONA[planeta](planeta === 'jupiter' ? 12 : 20));
      for (const [b1, b2] of planeta === 'jupiter' ? [[7, 17], [-19, -7]] : [[16, 24], [-24, -16]]) {
        const y1 = sy - Math.sin(b2 * RAD) * ry, y2 = sy - Math.sin(b1 * RAD) * ry;
        h.fillRect(sx - rx, y1, 2 * rx, Math.max(1, y2 - y1));
      }
      h.restore();
      h.font = `11px ${pismo}`;
      const kraj = Math.max(4, r * k * (planeta === 'saturn' ? 2.27 : 1)), jmena = [[sx - kraj, sy - 5, sx + kraj, sy + 5]];
      for (const { m, p } of body) {
        if (naKotouci(m) && m.dal) continue;
        let x = sx + p[0] * k, y = sy + p[1] * k, sipka = false;
        if (x < 6 || x > d - 6) { x = Math.max(8, Math.min(d - 8, x)); sipka = true; }
        tecka(h, m, x, y);
        h.fillStyle = popis;
        popisek(h, sipka ? `${x < d / 2 ? '← ' : ''}${m.nazev}${x < d / 2 ? '' : ' →'}` : m.nazev, x, y, jmena, d);
      }
    }

    // údaje pod obrázkem
    const mag = efem.jasnost(planeta, cas), vety = [`Průměr ${cislo(f.prumer)}″${mag !== null ? `, jasnost ${magnituda(mag)}` : ''}, osvětleno ${Math.round(f.osvetleni * 100)} %.`];
    if (planeta === 'saturn') vety.push(`Prstence jsou skloněné o ${cislo(Math.abs(f.sirka))}° a vidíme je ${f.sirka >= 0 ? 'ze severní' : 'z jižní'} strany.`);
    if (planeta === 'mars') vety.push(`Uprostřed kotouče je poledník ${Math.round(f.delka)}° (západní délka), k nám je natočená ${f.sirka >= 0 ? 'severní' : 'jižní'} polokoule o ${cislo(Math.abs(f.sirka), 0)}°.`);
    if (planeta === 'venus') vety.push(`Fázový úhel ${Math.round(f.fazovyUhel)}°: ${f.osvetleni > 0.5 ? 'víc než polovina' : 'srpek nebo méně než polovina'} kotouče je osvětlená.`);
    if (skryte.length) vety.push(`Za planetou: ${skryte.join(', ')}.`);
    if (pred.length) vety.push(`Před kotoučem: ${pred.join(', ')}.`);
    $('zblizka-cas').textContent = `${naHodinach(cas, tz)}${posun ? ` (posun ${posun > 0 ? '+' : '−'}${Math.round(Math.abs(posun) / 60)} min)` : ''}`;
    $('zblizka-udaje').textContent = vety.join(' ');
    platno.setAttribute('aria-label', `${nazvy(planeta)} zblízka, ${prevraceno ? 'obraz převrácený' : 'nahoře zenit'}. ${vety.join(' ')}`);
  }

  return { otevri };
}
