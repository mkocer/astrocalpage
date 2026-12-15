// Astronomické symboly jako vlastní tahy v poli 20 × 20 se středem v nule.

// barvy jsou v css/style.css, aby je mohl přepnout noční režim; hvězdokupy, mlhoviny a galaxie mají společnou
const DRUHY = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'meteor', 'star', 'constellation', 'comet', 'satellite'];
const TRIEDR = ['open_cluster', 'globular_cluster', 'nebula', 'galaxy', 'star_cloud', 'asterism'];
export const BARVY = Object.fromEntries([...DRUHY.map((k) => [k, `var(--t-${k})`]), ...TRIEDR.map((k) => [k, 'var(--t-triedr)']), ['double_star', 'var(--t-star)']]);

const tecka = (x, y) => `M${x} ${y}h.01`;
const TAHY = {
  // značky hvězdných map: kroužek z teček, kroužek s křížem, čtverec, elipsa
  star: 'M0-9L2-2L9 0L2 2L0 9L-2 2L-9 0L-2-2Z',
  // dvojhvězda jako na hvězdných mapách: kroužek přeškrtnutý vodorovnou čarou
  double_star: 'M0-5A5 5 0 1 0 .01-5M-9.5 0H9.5',
  open_cluster: [0, 45, 90, 135, 180, 225, 270, 315].map((u) => tecka((7.5 * Math.cos(u * Math.PI / 180)).toFixed(1), (7.5 * Math.sin(u * Math.PI / 180)).toFixed(1))).join(''),
  globular_cluster: 'M0-7.5A7.5 7.5 0 1 0 .01-7.5M-7.5 0H7.5M0-7.5V7.5',
  nebula: 'M-6.5-6.5H6.5V6.5H-6.5Z',
  galaxy: 'M-7.8 4.5A9 4.2-30 1 0 7.8-4.5A9 4.2-30 1 0-7.8 4.5Z',
  constellation: `M-8.5-3.5L-4.5 5L0-2L4.5 5L8.5-5${[[-8.5, -3.5], [-4.5, 5], [0, -2], [4.5, 5], [8.5, -5]].map(([x, y]) => `M${x - 1} ${y}h2M${x} ${y - 1}v2`).join('')}`,
  comet: 'M-4.5 1.5A3.2 3.2 0 1 0-4.49 1.5M-2 2L8-8M1 5L9-1M-5 0L1-9',
  // družice: těleso se dvěma slunečními panely
  satellite: 'M-2.5-2.5H2.5V2.5H-2.5ZM-9.5-2H-5V2H-9.5ZM5-2H9.5V2H5ZM-5 0H-2.5M2.5 0H5',
  star_cloud: 'M-6 5A4 4 0 0 1-5-3A5.5 5.5 0 0 1 5-3A4 4 0 0 1 6 5Z',
  asterism: `M-8-1H8M0-1V-5A2.5 2.5 0 1 1 3 -7${tecka(-8, -1)}${tecka(8, -1)}`,
  sun: 'M0-7.5A7.5 7.5 0 1 0 .01-7.5M0-.8A.8.8 0 1 0 .01-.8',
  mercury: 'M0-5A4 4 0 1 0 .01-5M0 3V10M-3.5 6.5H3.5M-4-9.5A4 4.3 0 0 0 4-9.5',
  venus: 'M0-9A5 5 0 1 0 .01-9M0 1V10M-4 5.5H4',
  mars: 'M-2-3A5.3 5.3 0 1 0-1.99-3M1.8-1.5L8-8M3-8H8V-3',
  jupiter: 'M-6-6C-4-10 2-9 1-4C.3-.5-3 2-7 4H7M4-8.5V9.5',
  saturn: 'M-3-10V5M-6.5-6.5H2M-3-.5C0-5 6-3.5 5 1C4.3 4 1.5 5.5 3 8.5C3.8 9.8 5.5 9.3 6 8',
  uranus: 'M-5.5-9V1M5.5-9V1M-5.5-4H5.5M0-9V3.5M0 3.5A2.8 2.8 0 1 0 .01 3.5',
  neptune: 'M0-9V9M-4 5H4M-6.5-8.5C-6.5-1 6.5-1 6.5-8.5',
  // radiant meteorického roje: stopy rozbíhající se od bodu
  meteor: 'M0-3V-9.5M0 3V9.5M-3 0H-9.5M3 0H9.5M-2.1-2.1L-6.5-6.5M2.1 2.1L6.5 6.5M2.1-2.1L6.5-6.5M-2.1 2.1L-6.5 6.5',
};

// Měsíc podle fáze, jak ho vidíme ze severní polokoule: dorůstá jako D, couvá jako C
const MESIC = {
  nov: 'M0-8A8 8 0 1 0 .01-8Z',
  dorusta: 'M-3.5-8A8 8 0 1 1-3.5 8A10 10 0 0 0-3.5-8Z',
  uplnek: 'M0-8A8 8 0 1 0 .01-8Z',
  couva: 'M3.5-8A8 8 0 1 0 3.5 8A10 10 0 0 1 3.5-8Z',
};
let faze = 'couva';

/** Nastaví fázi pro symbol Měsíce; vrátí true, když se změnila. Nov do 3 % (asi 1,5 dne), úplněk od 94 %. */
export function nastavFaziMesice(osvetleni, dorusta) {
  const nova = osvetleni < 0.03 ? 'nov' : osvetleni > 0.94 ? 'uplnek' : dorusta ? 'dorusta' : 'couva';
  const zmena = nova !== faze;
  faze = nova;
  return zmena;
}

/** Měsíc kolem novu se kreslí jen obrysem. */
export const plnySymbol = (k) => k === 'moon' && faze !== 'nov';

/** Tah symbolu (cesta SVG v poli 20 × 20), pro kresbu na plátno. */
export const tahSymbolu = (k) => (k === 'moon' ? MESIC[faze] : TAHY[k]);

export function symbol(k, x = 0, y = 0, meritko = 0.85, tah = 1.9) {
  return `<path transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${meritko})" d="${tahSymbolu(k)}"`
    + ` style="fill:${plnySymbol(k) ? BARVY.moon : 'none'};stroke:${BARVY[k]}" stroke-width="${((k === 'open_cluster' ? tah * 1.37 : tah) / meritko).toFixed(2)}"`
    + ' stroke-linecap="round" stroke-linejoin="round"/>';
}

/** Samostatný obrázek symbolu do textu a tabulky; název stojí vždy vedle něj. */
export const ikona = (k) =>
  `<svg class="ikona" viewBox="-11 -11 22 22" width="22" height="22" aria-hidden="true">${symbol(k, 0, 0, 0.9)}</svg>`;
