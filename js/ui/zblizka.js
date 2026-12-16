// Okénko „Zblízka“: planeta jako v dalekohledu. Venuše a Mars ve fázi, Jupiter s pásy a Galileovými měsíci,
// Saturn s prstenci a měsíci, Měsíc s mapou povrchu, librací a názvy moří. Nahoře zenit jako na obloze, nebo obraz převrácený jako v hvězdářském dalekohledu.

import { RAD } from '../jadro/efemerida.js';
import { fyzika, PLANETY } from '../jadro/planety.js';
import { mesicePlanety } from '../jadro/mesice.js';
import { naHodinach } from '../jadro/cas.js';
import { magnituda, obzorText } from '../jadro/popis.js';
import { naObzoru } from '../jadro/vecer.js';

export const ZBLIZKA = Object.keys(PLANETY);
const KLIC = 'astrocal-zblizka-prevraceno', KLIC_NAZVU = 'astrocal-zblizka-nazvy';
const NEJVETSI = 420;
// výchozí výřez: kolik šířky obrázku zabere kotouč (u Saturnu prstence)
const PODIL = { venus: 0.5, mars: 0.5, jupiter: 0.42, saturn: 0.84, moon: 0.9 };
const NEJVIC = { moon: 4 };   // největší přiblížení; mapa Měsíce víc nesnese

// barvy kotoučů podle planetografické šířky (°): body [šířka, r, g, b], mezi nimi plynulý přechod.
// Pásy Jupiteru a Saturnu jsou stylizace bez zdroje měření (NEB, SEB, NTB, STB, polární oblasti), bez Velké rudé skvrny.
const BODY = {
  jupiter: [[90, 168, 156, 142], [52, 182, 168, 150], [46, 192, 168, 140], [38, 226, 212, 188], [28, 196, 166, 132], [21, 233, 221, 197],
    [16, 172, 122, 86], [9, 166, 116, 80], [6, 232, 218, 190], [0, 238, 226, 200], [-6, 232, 218, 190], [-9, 178, 128, 90],
    [-13, 204, 166, 126], [-17, 176, 128, 92], [-21, 234, 222, 198], [-29, 198, 170, 136], [-36, 226, 212, 188], [-47, 192, 170, 142],
    [-55, 180, 168, 150], [-90, 168, 156, 142]],
  saturn: [[90, 176, 172, 150], [70, 186, 176, 146], [55, 210, 192, 146], [40, 226, 208, 160], [26, 214, 190, 138], [18, 206, 180, 128],
    [10, 232, 214, 166], [0, 238, 222, 174], [-10, 232, 214, 166], [-18, 206, 180, 128], [-26, 214, 190, 138], [-40, 226, 208, 160],
    [-55, 210, 192, 146], [-70, 186, 176, 146], [-90, 176, 172, 150]],
};
const podleSirky = (body) => (b) => {
  let k = 0;
  while (k < body.length - 2 && b < body[k + 1][0]) k++;
  const [b1, ...c1] = body[k], [b2, ...c2] = body[k + 1], t = Math.max(0, Math.min(1, (b1 - b) / (b1 - b2)));
  const h = t * t * (3 - 2 * t);
  return c1.map((x, i) => x + (c2[i] - x) * h);
};
const ZONA = {
  venus: () => [255, 241, 216],   // B−V 0,82 jako hvězdy třídy K0, oko ji ale vidí skoro bílou
  mars: (b) => (Math.abs(b) > 78 ? [244, 241, 234] : [214, 132, 90]),   // jen než se načte mapa povrchu
  jupiter: podleSirky(BODY.jupiter),
  saturn: podleSirky(BODY.saturn),
  moon: () => [196, 194, 188],   // jen než se načte mapa povrchu
};
// mapy povrchu, válcové, od délky lon0 do lon1 (východní délka, °), od severního pólu k jižnímu:
// Mars z mozaiky Vikingů (USGS), Měsíc z LRO WAC (NASA SVS, CGI Moon Kit), jen přivrácená strana a kus za okrajem
const TEXTURY = {
  mars: { src: 'textury/mars.jpg', lon0: -180, lon1: 180 },
  moon: { src: 'textury/mesic.jpg', lon0: -112.5, lon1: 112.5 },
};
// moře a krátery vidět triedrem: [název, šířka, východní délka (°), kráter?]; středy podle gazetteeru IAU (USGS)
const UTVARY = [
  ['Moře dešťů', 34.72, -14.91], ['Moře jasu', 27.29, 18.36], ['Moře klidu', 8.35, 30.83], ['Moře nepokojů', 16.18, 59.1],
  ['Moře hojnosti', -7.83, 53.67], ['Moře nektaru', -15.19, 34.6], ['Oceán bouří', 20.67, -56.68], ['Moře mraků', -20.59, -17.29],
  ['Moře vláhy', -24.48, -38.57], ['Moře chladu', 57.59, -0.01], ['Moře par', 13.2, 4.09],
  ['Tycho', -43.3, -11.22, true], ['Koperník', 9.62, -20.08, true], ['Kepler', 8.12, -38.01, true], ['Platón', 51.62, -9.38, true],
  ['Aristarchos', 23.73, -47.49, true], ['Grimaldi', -5.38, -68.36, true],
];
// místa přistání na přivrácené straně: [název, šířka, východní délka (°)]; tečky vždy, názvy od přiblížení 2×.
// Apollo: lunární moduly podle NASA NSSDCA (Wagner a kol. 2017, snímky LRO); ostatní podle seznamu umělých objektů
// na Měsíci v anglické Wikipedii (odkazuje na NSSDCA a zprávy agentur).
const PRISTANI = [
  ['Apollo 11', 0.67416, 23.47314], ['Apollo 12', -3.0128, -23.4219], ['Apollo 14', -3.64589, -17.47194], ['Apollo 15', 26.13239, 3.6333],
  ['Apollo 16', -8.9734, 15.5011], ['Apollo 17', 20.1911, 30.7723], ['Luna 9', 7.08, -64.37], ['Luna 16', -0.68, 56.3],
  ['Lunochod 1', 38.28, -35], ['Lunochod 2', 25.85, 30.45], ['Luna 24', 12.75, 62.2], ['Surveyor 1', -2.474, -43.339],
  ['Čchang-e 3', 44.12, -19.51], ['Čchang-e 5', 43.0576, -51.9161], ['Čandraján-3', -69.373, 32.319], ['SLIM', -13.316, 25.251],
  ['Blue Ghost 1', 18.5623, 61.8103],
];
const NAZVY_PRISTANI_OD = 2;   // přiblížení, od kterého mají místa přistání názvy
const nactene = {}, cekaji = {};
function textura(planeta, hotovo) {
  if (!TEXTURY[planeta]) return null;
  if (nactene[planeta] !== undefined) { if (!nactene[planeta]) cekaji[planeta]?.add(hotovo); return nactene[planeta]; }
  nactene[planeta] = null;
  cekaji[planeta] = new Set([hotovo]);
  const obr = new Image();
  obr.onload = () => {
    const c = document.createElement('canvas');
    c.width = obr.naturalWidth;
    c.height = obr.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(obr, 0, 0);
    nactene[planeta] = { ...TEXTURY[planeta], w: c.width, h: c.height, data: x.getImageData(0, 0, c.width, c.height).data };
    for (const h of cekaji[planeta]) h();
  };
  obr.onerror = () => { delete nactene[planeta]; };
  obr.src = TEXTURY[planeta].src;
  return null;
}
// prstence Saturnu: hranice v km od středu podle PDS Ring-Moon Systems Node (NASA, pds-rings.seti.org/saturn/saturn_tables.html):
// C, oblasti B1–B5, Cassiniho dělení, A s Enckeho mezerou. Barva a krytí jsou stylizace podle optické hloubky.
const PRSTENCE = [
  [74491, 91975, [128, 115, 90], 0.25],
  [91975, 99000, [206, 190, 156], 0.75], [99000, 104000, [226, 210, 174], 0.9], [104000, 110000, [236, 222, 186], 1],
  [110000, 116500, [226, 210, 174], 0.92], [116500, 117500, [214, 198, 162], 0.8],
  [117500, 122050, [110, 100, 82], 0.12],
  [122050, 133423, [208, 194, 158], 0.8], [133745, 136770, [196, 182, 148], 0.65],
];

// ztmavení k okraji: Venuše skoro žádné (husté mraky), plynní obři výrazné
const OKRAJ = { venus: 0.12, mars: 0.3, jupiter: 0.38, saturn: 0.38, moon: 0 };

const skalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vektorovy = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const jednotkovy = (v) => { const d = Math.hypot(...v); return v.map((x) => x / d); };
const cislo = (x, mist = 1) => x.toFixed(mist).replace('.', ',').replace('-', '−');

/** Posun času v okénku: minuty, hodiny nebo dny. */
const posunText = (s) => (s >= 86400 ? `${cislo(s / 86400, s % 86400 ? 1 : 0)} d` : s >= 3600 ? `${cislo(s / 3600, s % 3600 ? 1 : 0)} h` : `${Math.round(s / 60)} min`);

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


/** Geometrie kotouče v čase: osy obrazu (nahoru zenit), natočení pólu, směr ke Slunci. Bez dat vyhodí výjimku. */
function geometrie(planeta, efem, misto, cas, prevraceno) {
  const l = efem.hvezdnyCas(cas) * 15 * RAD + misto.lon;
  const v = efem.vektor(misto, planeta, cas, Math.cos(l), Math.sin(l));
  const slunce = efem.geocentricky('sun', cas);
  const zenit = [Math.cos(misto.lat) * Math.cos(l), Math.cos(misto.lat) * Math.sin(l), Math.sin(misto.lat)];
  const f = fyzika(planeta, v, slunce, cas), vzd = Math.hypot(...v), u = v.map((x) => x / vzd);
  // osy obrazu: nahoru k zenitu, doprava (při pohledu na planetu); převrácený obraz obojí obrátí
  const nahoru = jednotkovy(zenit.map((x, i) => x - skalar(zenit, u) * u[i])), doprava = vektorovy(u, nahoru);
  const znam = prevraceno ? -1 : 1;
  const naObraz = (w) => [znam * skalar(w, doprava), -znam * skalar(w, nahoru)];   // radiány na plátně (y dolů)
  const r = f.prumer / 2 / 3600 * RAD;   // poloměr kotouče v radiánech

  // natočení: pól na obraze (úhel od „nahoru“ po směru hodin), šířka středu kotouče, Slunce
  const [px, py] = naObraz(f.pol), uhel = Math.atan2(px, -py), cu = Math.cos(uhel), su = Math.sin(uhel);
  const otoc = ([x, y]) => [x * cu + y * su, -x * su + y * cu];   // obraz → soustava s pólem nahoru
  const D = f.sirka * RAD, q = 1 - f.zplosteni, stredDelka = -(f.delka ?? 0) * RAD;   // východní délka středu kotouče
  const [wx, wy] = otoc(naObraz(jednotkovy(slunce.map((x, i) => x - v[i])))), wn = Math.hypot(wx, wy) || 1;
  const i = f.fazovyUhel * RAD, vb = [Math.cos(D), 0, Math.sin(D)], eY = [-Math.sin(D), 0, Math.cos(D)];
  const sb = [0, 1, 2].map((k) => Math.cos(i) * vb[k] + Math.sin(i) * ((wx / wn) * (k === 1 ? 1 : 0) + (-wy / wn) * eY[k]));
  return { v, slunce, u, vzd, f, naObraz, r, uhel, cu, su, otoc, D, q, stredDelka, vb, sb };
}

/** Barvy podle režimu; v červeném nočním režimu jen odstíny červené. */
function barvy() {
  const s = getComputedStyle(document.documentElement), hlubina = s.getPropertyValue('--hlubina').trim(), popis = s.getPropertyValue('--popis').trim();
  const cervena = s.getPropertyValue('--hvezdy-barevne').trim() === '0';
  const rgb = (b) => (cervena ? [Math.round((b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11)), Math.round((b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11) * 0.19), 0] : b);
  const css = (b, a = 1) => `rgb(${rgb(b).join(' ')} / ${a})`;
  return { hlubina, popis, cervena, rgb, css };
}

/** Pixely kotouče do ImageData: S je strana plátna, (stx, sty) střed a Rd rovníkový poloměr v pixelech. Vrací jen výřez na plátně. */
function kotouc(planeta, g, rgb, tex, S, stx, sty, Rd) {
  const { f, otoc, D, q, stredDelka, vb, sb } = g, mesic = planeta === 'moon';
  const pul = Math.ceil(Rd) + 2;
  const x0 = Math.max(0, Math.floor(stx - pul)), x1 = Math.min(S, Math.ceil(stx + pul));
  const y0 = Math.max(0, Math.floor(sty - pul)), y1 = Math.min(S, Math.ceil(sty + pul));
  // popelavý svit: neosvětlenou část Měsíce slabě osvětluje Země, nejvíc kolem novu
  const popelavy = mesic ? 0.16 * (1 - f.osvetleni) ** 2 : 0;
  if (!(pul > 1 && x1 > x0 && y1 > y0)) return null;
  const sirkaV = x1 - x0, obr = new ImageData(sirkaV, y1 - y0), data = obr.data;
  const a2 = vb[0] ** 2 + vb[1] ** 2 + (vb[2] / q) ** 2, zona = ZONA[planeta];
  const qn = Math.sqrt(1 - (1 - q * q) * Math.cos(D) ** 2);   // zdánlivé zploštění kotouče
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const [xr, yr] = otoc([(xx + 0.5 - stx) / Rd, (yy + 0.5 - sty) / Rd]), X = xr, Y = -yr;
      const okraj = (1 - Math.hypot(X, Y / qn)) * Rd;
      if (okraj <= -1) continue;
      const A = [-Math.sin(D) * Y, X, Math.cos(D) * Y];
      const b = 2 * (A[0] * vb[0] + A[1] * vb[1] + A[2] * vb[2] / (q * q)), cc = A[0] ** 2 + A[1] ** 2 + (A[2] / q) ** 2 - 1;
      const disk = Math.max(0, b * b - 4 * a2 * cc), t = (-b + Math.sqrt(disk)) / (2 * a2);
      const P = [A[0] + t * vb[0], A[1] + t * vb[1], A[2] + t * vb[2]];
      const n = jednotkovy([P[0], P[1], P[2] / (q * q)]);
      const mu = Math.max(0, skalar(n, vb)), svit = skalar(n, sb);
      if (svit <= -0.02 && !mesic) continue;
      // Měsíc bez ztmavení k okraji (Lommelův–Seeligerův zákon): v úplňku je kotouč jasný až k okraji
      const jas = mesic ? Math.max(popelavy, Math.min(1, svit > 0 ? 2 * svit / (svit + mu + 1e-6) : 0) ** 0.6)
        : Math.min(1, Math.max(0, svit + 0.02) * 1.6) ** 0.5 * (1 - OKRAJ[planeta] + OKRAJ[planeta] * Math.sqrt(mu));
      let barvaBodu;
      if (tex) {   // doprava je na planetě východ
        const dl = (((stredDelka + Math.atan2(P[1], P[0])) / RAD + 540) % 360) - 180, sir = Math.atan2(P[2], Math.hypot(P[0], P[1]));
        // dvojlineárně mezi čtyřmi sousedy, ať přiblížená mapa není čtverečkovaná
        const fx = Math.max(0, Math.min(tex.w - 1.001, (dl - tex.lon0) / (tex.lon1 - tex.lon0) * tex.w - 0.5));
        const fy = Math.max(0, Math.min(tex.h - 1.001, (0.5 - sir / Math.PI) * tex.h - 0.5));
        const tx = Math.floor(fx), ty = Math.floor(fy), ax = fx - tx, ay = fy - ty, o = 4 * (ty * tex.w + tx), o2 = o + 4 * tex.w;
        barvaBodu = [0, 1, 2].map((k) => (tex.data[o + k] * (1 - ax) + tex.data[o + 4 + k] * ax) * (1 - ay)
          + (tex.data[o2 + k] * (1 - ax) + tex.data[o2 + 4 + k] * ax) * ay);
      } else barvaBodu = zona(Math.asin(Math.max(-1, Math.min(1, n[2]))) / RAD);
      const [cr, cg, cb] = rgb(barvaBodu);
      const k = 4 * ((yy - y0) * sirkaV + xx - x0);
      data[k] = cr * jas; data[k + 1] = cg * jas; data[k + 2] = cb * jas;
      data[k + 3] = 255 * Math.min(1, Math.max(0, okraj + 1) / 1.5) * (mesic ? 1 : Math.min(1, (svit + 0.02) * 20));
    }
  }
  return { obr, x0, y0 };
}

const male = new Map();
/**
 * Malý Měsíc s mapou pro kompas jako data URL: stejný výpočet jako zblízka (fáze, librace, nahoře zenit),
 * průměr v CSS pixelech. Dokud se mapa nenačte, vrátí null a po načtení zavolá hotovo().
 */
export function malyMesic({ efem, misto, cas }, prumer, hotovo) {
  const tex = textura('moon', hotovo);
  if (!tex) return null;
  const { rgb, cervena } = barvy(), S = Math.max(8, Math.round(prumer * (devicePixelRatio || 1)));
  const klic = `${S}|${Math.round(cas / 600)}|${cervena}|${misto.lat}|${misto.lon}`;   // za 10 minut se Měsíc viditelně nezmění
  if (male.has(klic)) return male.get(klic);
  let g;
  try { g = geometrie('moon', efem, misto, cas, false); } catch { return null; }
  const k = kotouc('moon', g, rgb, tex, S, S / 2, S / 2, S / 2 - 1);
  if (!k) return null;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  c.getContext('2d').putImageData(k.obr, k.x0, k.y0);
  if (male.size > 20) male.clear();
  male.set(klic, c.toDataURL());
  return male.get(klic);
}

/** Okénko nad <dialog id="okno-zblizka">; stav() vrací {efem, pravidla, misto (pozorovatel), cas, tz, nazvy}. */
export function zblizka(stav) {
  const $ = (id) => document.getElementById(id);
  const okno = $('okno-zblizka'), platno = $('zblizka-platno'), prehled = $('zblizka-prehled');
  let planeta = null, posun = 0, meritko = 1, prevraceno = localStorage.getItem(KLIC) === '1', nyni = null;
  let pan = [0, 0], polomer = 1;   // posun přiblíženého kotouče v poloměrech (při přiblížení zůstane střed na stejném místě)
  let nazvy = localStorage.getItem(KLIC_NAZVU) !== '0';

  // u Měsíce velké kroky po dni, ať jde vidět, jak se posouvá terminátor
  const velky = () => (planeta === 'moon' ? 86400 : 3600);
  const tlacitka = { 'zblizka-zpet-h': -1, 'zblizka-zpet': -600, 'zblizka-dal': 600, 'zblizka-dal-h': 1 };
  for (const [id, s] of Object.entries(tlacitka)) $(id).addEventListener('click', () => { posun += Math.abs(s) === 1 ? s * velky() : s; kresli(); });
  $('zblizka-nazvy').addEventListener('click', () => {
    nazvy = !nazvy;
    localStorage.setItem(KLIC_NAZVU, nazvy ? '1' : '0');
    kresli();
  });
  $('zblizka-ted').addEventListener('click', () => { posun = 0; kresli(); });
  $('zblizka-mensi').addEventListener('click', () => { meritko = Math.max(0.25, meritko / 2); if (meritko <= 1) pan = [0, 0]; kresli(); });

  // tah po přiblíženém obrázku posouvá kotouč; během tahu se jen posune hotový obrázek, po puštění se překreslí
  let tah = null;
  platno.addEventListener('pointerdown', (e) => {
    if (meritko <= 1) return;
    const kopie = document.createElement('canvas');
    kopie.width = platno.width;
    kopie.height = platno.height;
    kopie.getContext('2d').drawImage(platno, 0, 0);
    tah = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, kopie };
    try { platno.setPointerCapture(e.pointerId); } catch { /* prst už zmizel */ }
  });
  platno.addEventListener('pointermove', (e) => {
    if (!tah || e.pointerId !== tah.id) return;
    tah.dx = e.clientX - tah.x;
    tah.dy = e.clientY - tah.y;
    const c = platno.getContext('2d'), d = platno.clientWidth;
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--hlubina').trim();
    c.fillRect(0, 0, d, d);
    c.drawImage(tah.kopie, tah.dx, tah.dy, d, d);
  });
  const pustit = (e) => {
    if (!tah || e.pointerId !== tah.id) return;
    const omez = (x) => Math.max(-1, Math.min(1, x));
    pan = [omez(pan[0] + tah.dx / polomer), omez(pan[1] + tah.dy / polomer)];
    tah = null;
    kresli();
  };
  platno.addEventListener('pointerup', pustit);
  platno.addEventListener('pointercancel', pustit);
  $('zblizka-vetsi').addEventListener('click', () => { meritko = Math.min(NEJVIC[planeta] ?? 16, meritko * 2); kresli(); });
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
    pan = [0, 0];
    nyni = stav();
    okno.showModal();
    kresli();
  }

  function kresli() {
    const { efem, pravidla, misto, cas: cas0, tz, nazvy: jmeno } = nyni, cas = cas0 + posun, mesic = planeta === 'moon';
    $('nadpis-zblizka').textContent = `${jmeno(planeta)} zblízka`;
    for (const [id, znak] of [['zblizka-zpet-h', '−'], ['zblizka-dal-h', '+']]) {
      const b = $(id), smer = znak === '−' ? 'zpět' : 'dál';
      b.textContent = `${znak}1 ${mesic ? 'd' : 'h'}`;
      b.title = `O ${mesic ? 'den' : 'hodinu'} ${smer}`;
      b.setAttribute('aria-label', b.title);
    }
    $('zblizka-nazvy').hidden = !mesic;
    $('zblizka-nazvy').setAttribute('aria-pressed', nazvy);
    $('zblizka-vetsi').disabled = meritko >= (NEJVIC[planeta] ?? 16);
    $('zblizka-prevratit').setAttribute('aria-pressed', prevraceno);
    $('zblizka-ted').disabled = posun === 0;
    let g;
    try { g = geometrie(planeta, efem, misto, cas, prevraceno); } catch {
      $('zblizka-udaje').textContent = 'Pro tento čas nejsou data. Vraťte čas zpět.';
      return;
    }
    const { v, u, vzd, f, naObraz, r, uhel, cu, su, otoc, D, q, stredDelka, vb, sb } = g;
    const mesice = mesicePlanety(planeta, cas, v).map((m) => {
      const d = Math.hypot(...m.v), smer = m.v.map((x, i) => x / d - u[i]);
      return { ...m, xy: naObraz(smer), dal: d > vzd };
    });

    const { hlubina, popis, cervena, rgb, css } = barvy();
    const d = Math.min(NEJVETSI, okno.clientWidth - 32 || NEJVETSI), dpr = devicePixelRatio || 1;
    const naPx = d * PODIL[planeta] / 2 / (r * (planeta === 'saturn' ? PRSTENCE.at(-1)[1] / PLANETY.saturn.rov : 1)) * meritko;

    platno.width = platno.height = Math.round(d * dpr);
    platno.style.width = platno.style.height = `${d}px`;
    const c = platno.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = hlubina;
    c.fillRect(0, 0, d, d);
    const R = r * naPx;   // rovníkový poloměr v px
    polomer = R;
    platno.style.touchAction = meritko > 1 ? 'none' : '';
    platno.style.cursor = meritko > 1 ? 'grab' : '';
    const cx = d / 2 + pan[0] * R, cy = d / 2 + pan[1] * R;   // střed kotouče na plátně

    // prstence v soustavě s pólem nahoru; přední půlka znovu přes planetu
    const prstence = (predni) => {
      if (planeta !== 'saturn') return;
      const sinB = Math.abs(Math.sin(D));
      c.save();
      c.translate(cx, cy);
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

    // kotouč bod po bodu: průsečík paprsku se zploštělým elipsoidem, barva podle šířky, osvětlení a ztmavení k okraji;
    // počítá se jen ta část kotouče, která je na plátně (přiblížený Měsíc přesahuje)
    const S = Math.round(d * dpr), k = kotouc(planeta, g, rgb, textura(planeta, () => okno.open && kresli()), S, cx * dpr, cy * dpr, R * dpr);
    if (k) {
      const pomocne = document.createElement('canvas');
      pomocne.width = pomocne.height = S;
      pomocne.getContext('2d').putImageData(k.obr, k.x0, k.y0);
      c.drawImage(pomocne, 0, 0, d, d);
    }
    // názvy moří a kráterů na osvětlené části přivrácené strany
    if (mesic && nazvy) {
      c.font = `11px ${getComputedStyle(document.body).fontFamily}`;
      c.lineJoin = 'round';
      const obsazenoN = [];
      /** Bod povrchu na plátně, nebo null u okraje, ve stínu a mimo plátno. */
      const naPlatne = (b, l) => {
        const B = b * RAD, L = l * RAD - stredDelka;
        const P = [Math.cos(B) * Math.cos(L), Math.cos(B) * Math.sin(L), Math.sin(B)];
        if (skalar(P, vb) < 0.25 || skalar(P, sb) < 0.03) return null;
        const X = P[1], Y = -Math.sin(D) * P[0] + Math.cos(D) * P[2];   // v soustavě s pólem nahoru
        const x = cx + (X * cu - (-Y) * su) * R, y = cy + (X * su + (-Y) * cu) * R;
        return x < 0 || x > d || y < 0 || y > d ? null : [x, y];
      };
      // místa přistání: modré tečky, při přiblížení i s názvem (menším, aby nepřekryly moře)
      const pristani = PRISTANI.map(([nazev, b, l]) => [nazev, naPlatne(b, l)]).filter(([, p]) => p);
      c.fillStyle = css([110, 180, 255]);
      c.strokeStyle = css([20, 24, 40], 0.8);
      c.lineWidth = 1;
      for (const [, [x, y]] of pristani) {
        c.beginPath(); c.arc(x, y, 2.2, 0, 2 * Math.PI); c.fill(); c.stroke();
        obsazenoN.push([x - 3, y - 3, x + 3, y + 3]);
      }
      for (const [nazev, b, l, krater] of UTVARY) {
        const p = naPlatne(b, l);
        if (!p) continue;
        const [x, y] = p;
        const ty = krater ? y - 9 : y, w = c.measureText(nazev).width, box = [x - w / 2 - 2, ty - 7, x + w / 2 + 2, ty + 7];
        if (obsazenoN.some((o) => box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3])) continue;
        obsazenoN.push(box);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 3;
        c.strokeStyle = css([20, 24, 40], 0.75);
        c.fillStyle = css(krater ? [255, 226, 150] : [236, 240, 255]);
        if (krater) { c.beginPath(); c.arc(x, y, 1.8, 0, 2 * Math.PI); c.fill(); }
        c.strokeText(nazev, x, ty);
        c.fillText(nazev, x, ty);
      }
      if (meritko >= NAZVY_PRISTANI_OD) {
        c.font = `10px ${getComputedStyle(document.body).fontFamily}`;
        for (const [nazev, [x, y]] of pristani) {
          // vpravo od tečky, jinak vlevo, nad, pod; když se nikam nevejde, zůstane jen tečka
          const w = c.measureText(nazev).width;
          for (const [tx, ty, kotva] of [[x + 5, y, 'left'], [x - 5, y, 'right'], [x, y - 9, 'center'], [x, y + 9, 'center']]) {
            const x0 = kotva === 'left' ? tx : kotva === 'right' ? tx - w : tx - w / 2, box = [x0 - 1, ty - 6, x0 + w + 1, ty + 6];
            if (box[0] < 0 || box[2] > d || obsazenoN.some((o) => box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3])) continue;
            obsazenoN.push(box);
            c.textAlign = kotva;
            c.textBaseline = 'middle';
            c.lineWidth = 3;
            c.strokeStyle = css([20, 24, 40], 0.75);
            c.fillStyle = css([160, 205, 255]);
            c.strokeText(nazev, tx, ty);
            c.fillText(nazev, tx, ty);
            break;
          }
        }
      }
      c.textBaseline = 'alphabetic';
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
      const x = cx + m.xy[0] * naPx, y = cy + m.xy[1] * naPx;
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
        h.strokeStyle = css(PRSTENCE[3][2], 0.9);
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
    const mag = efem.jasnost(planeta, cas), prumer = mesic ? `${cislo(f.prumer / 60)}′` : `${cislo(f.prumer)}″`;
    const vety = [`Průměr ${prumer}${mag !== null ? `, jasnost ${magnituda(mag)}` : ''}, osvětleno ${Math.round(f.osvetleni * 100)} %.`];
    // pod obzorem: obrázek platí, ale planeta teď vidět není
    const alt = efem.poloha(misto, planeta, cas).alt;
    const obzor = alt < 0 && naObzoru(efem, pravidla, misto, planeta, cas);
    if (obzor && !obzor.nad) vety.unshift(`${jmeno(planeta)} je ${Math.max(1, Math.round(-alt))}° pod obzorem, ${obzorText(obzor, tz)}.`);
    if (planeta === 'saturn') vety.push(`Prstence jsou skloněné o ${cislo(Math.abs(f.sirka))}° a vidíme je ${f.sirka >= 0 ? 'ze severní' : 'z jižní'} strany.`);
    if (planeta === 'mars') vety.push(`Uprostřed kotouče je poledník ${Math.round(f.delka)}° (západní délka), k nám je natočená ${f.sirka >= 0 ? 'severní' : 'jižní'} polokoule o ${cislo(Math.abs(f.sirka), 0)}°.`);
    if (planeta === 'venus') vety.push(`Fázový úhel ${Math.round(f.fazovyUhel)}°: ${f.osvetleni > 0.5 ? 'víc než polovina' : 'srpek nebo méně než polovina'} kotouče je osvětlená.`);
    if (mesic) {
      // librace: o kolik stupňů je k nám natočený okraj; východ je strana Moře nepokojů
      const l = ((-f.delka) % 360 + 540) % 360 - 180, b = f.sirka;
      vety.push(`Librace: k nám je natočený ${b >= 0 ? 'severní' : 'jižní'} okraj o ${cislo(Math.abs(b))}° a ${l >= 0 ? 'východní (u Moře nepokojů)' : 'západní (u Oceánu bouří)'} o ${cislo(Math.abs(l))}°.`);
    }
    if (skryte.length) vety.push(`Za planetou: ${skryte.join(', ')}.`);
    if (pred.length) vety.push(`Před kotoučem: ${pred.join(', ')}.`);
    $('zblizka-cas').textContent = `${naHodinach(cas, tz)}${posun ? ` (posun ${posun > 0 ? '+' : '−'}${posunText(Math.abs(posun))})` : ''}`;
    $('zblizka-udaje').textContent = vety.join(' ');
    platno.setAttribute('aria-label', `${jmeno(planeta)} zblízka, ${prevraceno ? 'obraz převrácený' : 'nahoře zenit'}. ${vety.join(' ')}`);
  }

  return { otevri };
}
