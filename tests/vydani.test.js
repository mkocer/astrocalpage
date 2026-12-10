// Service worker musí znát všechny soubory aplikace a mít stejné číslo verze.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VERZE } from '../version.js';
import { ROKY } from '../js/data.js';

const koren = new URL('../', import.meta.url);
const cti = (f) => fs.readFileSync(new URL(f, koren), 'utf8');
const sw = cti('sw.js');
const seznam = (jmeno) => [...sw.match(new RegExp(`const ${jmeno} = \\[([\\s\\S]*?)\\];`))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const soubory = [...seznam('SOUBORY'), ...seznam('NA_VYZADANI')];

test('číslo verze je v sw.js a version.js stejné', () => {
  assert.equal(sw.match(/const VERZE = '([^']+)'/)[1], VERZE);
});

test('seznam souborů je úplný a všechny existují', () => {
  for (const s of soubory) assert.ok(fs.existsSync(new URL(s, koren)), s);
  const skripty = fs.readdirSync(new URL('js/', koren), { recursive: true }).filter((s) => s.endsWith('.js')).map((s) => `js/${s}`);
  for (const s of [...skripty, ...ROKY.flatMap((r) => [`data/polohy-${r}.json`, `data/jevy-${r}.json`]), ...[...cti('js/data.js').matchAll(/json\('([^']+)'\)/g)].map((m) => `data/${m[1]}`)]) assert.ok(soubory.includes(s), `v sw.js chybí ${s}`);
  for (const [, s] of cti('index.html').matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.ok(soubory.includes(s), `v sw.js chybí ${s}`);
});

test('každý prvek, který obrazovky hledají, na stránce je', () => {
  const html = cti('index.html');
  for (const f of ['dnes', 'misto', 'hledac', 'rezim', 'aktualizace']) {
    for (const [, id] of cti(`js/ui/${f}.js`).matchAll(/(?:\$|getElementById)\('([^']+)'\)/g)) {
      assert.ok(html.includes(`id="${id}"`), `${f}.js hledá #${id}`);
    }
  }
});

test('service worker: instalace, práce bez sítě a výměna verze', async () => {
  const vm = await import('node:vm');
  const scope = 'https://example.org/astrocalpage/';
  const uloziste = new Map();
  let sit = true, stazeno = [], preskoceno = 0;
  const stahni = async (r) => {
    const u = r.url ?? r;
    stazeno.push([u, r.cache]);
    if (!sit) throw new TypeError('offline');
    return new Response(`obsah ${u}`);
  };
  const cache = (m) => ({
    addAll: async (seznam) => { for (const r of seznam) m.set(r.url, await stahni(r)); },
    match: async (u) => m.get(u)?.clone(),
    put: async (u, o) => { m.set(u, o); },
  });
  const caches = {
    open: async (k) => { if (!uloziste.has(k)) uloziste.set(k, new Map()); return cache(uloziste.get(k)); },
    keys: async () => [...uloziste.keys()],
    delete: async (k) => uloziste.delete(k),
    match: async (u) => { for (const m of uloziste.values()) if (m.has(u)) return m.get(u).clone(); },
  };
  const spust = (kod) => {
    const posluchaci = {};
    const self = { registration: { scope }, clients: { claim: async () => {} }, skipWaiting: async () => { preskoceno++; }, addEventListener: (j, f) => { posluchaci[j] = f; } };
    vm.runInNewContext(kod, { self, caches, URL, Request, fetch: stahni });
    return async (j, d = {}) => {
      let p;
      posluchaci[j]({ ...d, waitUntil: (x) => { p = x; }, respondWith: (x) => { p = x; } });
      return p;
    };
  };
  const dej = (s) => ({ request: { method: 'GET', url: scope + s } });

  const prvni = spust(sw);
  await prvni('install');
  await prvni('activate');
  assert.ok(stazeno.every(([, c]) => c === 'reload'), 'instalace musí obejít mezipaměť prohlížeče');
  const rok = new Date().getFullYear(), ulozeno = (k, r) => uloziste.get(k).has(`${scope}data/polohy-${r}.json`);
  for (const r of [rok, rok + 1]) assert.equal(ulozeno(`astrocal-${VERZE}`, r), ROKY.includes(r), `${r} musí být k dispozici hned`);
  const vzdaleny = ROKY.findLast((r) => r > rok + 1);
  if (vzdaleny) {
    assert.ok(!ulozeno(`astrocal-${VERZE}`, vzdaleny), 'vzdálené roky se nestahují předem');
    await prvni('fetch', dej(`data/polohy-${vzdaleny}.json`));
  }
  await prvni('fetch', dej('data/mista-evropa.json'));
  sit = false;
  for (const s of ['', 'index.html', 'js/main.js?x=1', 'data/mista-evropa.json']) assert.ok((await prvni('fetch', dej(s))).ok, s);
  assert.equal(await prvni('fetch', dej('zkousky/tisk.html')), undefined);
  assert.equal(await prvni('fetch', { request: { method: 'GET', url: 'https://jinde.example/' } }), undefined);

  sit = true;
  const druha = spust(sw.replace(/const VERZE = '[^']+'/, "const VERZE = 'x'"));
  await druha('install');
  await druha('activate');
  assert.equal(preskoceno, 2, 'nová verze nesmí čekat na zavření stránek');
  assert.deepEqual([...uloziste.keys()], ['astrocal-x']);
  assert.ok(uloziste.get('astrocal-x').has(`${scope}data/mista-evropa.json`));
  if (vzdaleny) assert.ok(ulozeno('astrocal-x', vzdaleny), 'otevřený rok zůstane i v další verzi');
});

test('noční režim přebarví všechno a nesvítí modře', () => {
  const css = cti('css/style.css'), blok = (zacatek) => css.slice(css.indexOf(zacatek), css.indexOf('\n}', css.indexOf(zacatek)));
  const barvy = (b) => new Map([...b.matchAll(/(--[\w-]+): (#[0-9A-F]{6}|rgb\([^)]+\));/g)].map((m) => [m[1], m[2]]));
  const bezne = barvy(blok(':root {')), cervene = barvy(blok(':root[data-rezim="cervena"] {'));
  assert.ok(bezne.size > 25);
  assert.deepEqual([...cervene.keys()].sort(), [...bezne.keys()].sort());
  const slozky = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (const [k, v] of cervene) if (v[0] === '#') {
    const [r, g, b] = slozky(v);
    assert.ok(b === 0 && g <= 0x30 && g <= r / 5 + 1, `${k} ${v}`);
  }
  // mimo oba bloky barev nesmí být barva napsaná přímo
  const zbytek = css.replace(blok(':root {'), '').replace(blok(':root[data-rezim="cervena"] {'), '').replace(/var\(--zaves, [^;]+;/, '');
  assert.deepEqual(zbytek.match(/#[0-9A-Fa-f]{6}\b|rgb\(/g), null);
  for (const f of ['kresba/symboly', 'kresba/cifernik', 'kresba/pas', 'kresba/mesic', 'ui/skyview']) assert.equal(cti(`js/${f}.js`).match(/#[0-9A-Fa-f]{6}\b/), null, f);
  // čitelnost textu v obou režimech
  const jas = (h) => { const [r, g, b] = slozky(h).map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const kontrast = (a, b) => { const [x, y] = [jas(a), jas(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const p of [bezne, cervene]) for (const t of ['--svetly', '--popis', '--zlato']) for (const z of ['--noc', '--hlubina']) {
    assert.ok(kontrast(p.get(t), p.get(z)) >= 4.5, `${t} na ${z}: ${kontrast(p.get(t), p.get(z)).toFixed(2)}`);
  }
});
