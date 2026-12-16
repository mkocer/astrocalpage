// Aplikace bez připojení. Každá verze se stáhne celá najednou, takže se nikdy nesmíchají staré a nové soubory.
// Po každé změně webu zvýšit VERZE tady i ve version.js; nový soubor přidat do SOUBORY (hlídá test).

const VERZE = '1.10.11';
const CACHE = `astrocal-${VERZE}`;
const SOUBORY = [
  'index.html', 'version.js', 'manifest.webmanifest', 'css/style.css',
  'ikony/favicon.svg', 'ikony/favicon-48.png', 'ikony/ikona-180.png', 'ikony/ikona-192.png', 'ikony/ikona-512.png',
  'js/main.js', 'js/data.js',
  'js/jadro/cas.js', 'js/jadro/doporuceni.js', 'js/jadro/efemerida.js', 'js/jadro/komety.js', 'js/jadro/mista.js', 'js/jadro/hvezdy.js', 'js/jadro/objekty.js', 'js/jadro/mesice.js', 'js/jadro/planety.js', 'js/jadro/popis.js', 'js/jadro/pruchody.js', 'js/jadro/roje.js', 'js/jadro/satelity.js', 'js/jadro/vecer.js', 'js/jadro/zatmeni.js',
  'js/vendor/sgp4/io.js', 'js/vendor/sgp4/constants.js', 'js/vendor/sgp4/ext.js', 'js/vendor/sgp4/propagation/sgp4init.js', 'js/vendor/sgp4/propagation/sgp4.js',
  'js/vendor/sgp4/propagation/initl.js', 'js/vendor/sgp4/propagation/gstime.js', 'js/vendor/sgp4/propagation/dpper.js', 'js/vendor/sgp4/propagation/dscom.js',
  'js/vendor/sgp4/propagation/dsinit.js', 'js/vendor/sgp4/propagation/dspace.js', 'js/vendor/sgp4/propagation/SatRec.js',
  'js/kresba/cifernik.js', 'js/kresba/krajina.js', 'js/kresba/mesic.js', 'js/kresba/pas.js', 'js/kresba/symboly.js',
  'js/ui/aktualizace.js', 'js/ui/dnes.js', 'js/ui/hledac.js', 'js/ui/misto.js', 'js/ui/rezim.js', 'js/ui/skyview.js', 'js/ui/strelka.js', 'js/ui/zblizka.js', 'js/ui/tah.js',
  'data/pravidla.json', 'data/objekty.json', 'data/mista-cr.json', 'data/hvezdy-6.json', 'data/souhvezdi-cary.json', 'data/souhvezdi-hranice.json', 'data/mlecna-draha.json', 'data/deklinace.json',
  'data/jevy-2025.json', 'data/jevy-2026.json', 'data/jevy-2027.json', 'data/jevy-2028.json', 'data/jevy-2029.json', 'data/jevy-2030.json',
  'data/jevy-2031.json', 'data/jevy-2032.json', 'data/jevy-2033.json', 'data/jevy-2034.json', 'data/jevy-2035.json',
];
// uloží se až při prvním použití a pak se přenáší i do dalších verzí; letošní a příští rok se stáhne vždy
const NA_VYZADANI = [
  'data/mista-evropa.json', 'data/hvezdy-7.json', 'textury/mars.jpg', 'textury/mesic.jpg',
  'data/polohy-2025.json', 'data/polohy-2026.json', 'data/polohy-2027.json', 'data/polohy-2028.json',
  'data/polohy-2029.json', 'data/polohy-2030.json', 'data/polohy-2031.json', 'data/polohy-2032.json',
  'data/polohy-2033.json', 'data/polohy-2034.json', 'data/polohy-2035.json',
];
/** Letošní a příští rok; den po Novém roce ještě i loňský kvůli silvestrovské noci. */
const letos = () => {
  const r = new Date().getFullYear();
  return [...new Set([new Date(Date.now() - 2 * 86400e3).getFullYear(), r, r + 1])].map((x) => `data/polohy-${x}.json`);
};

const adresa = (s) => new URL(s, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const seznam = [...SOUBORY];
    const roky = letos();
    for (const s of NA_VYZADANI) if (roky.includes(s) || await caches.match(adresa(s))) seznam.push(s);
    const cache = await caches.open(CACHE);
    await cache.addAll(seznam.map((s) => new Request(adresa(s), { cache: 'reload' })));
    // nečekat na zavření stránek: otevřená stránka má všechny skripty načtené a další otevření bude celé nové
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('astrocal-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const cesta = url.pathname.slice(new URL(self.registration.scope).pathname.length) || 'index.html';
  if (!SOUBORY.includes(cesta) && !NA_VYZADANI.includes(cesta)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const ulozene = await cache.match(adresa(cesta));
    if (ulozene) return ulozene;
    const o = await fetch(adresa(cesta), { cache: 'no-cache' });
    if (o.ok) await cache.put(adresa(cesta), o.clone()).catch(() => {});
    return o;
  })());
});
