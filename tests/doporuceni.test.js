// Doporučené cíle pro triedr: pořadí podle jasnosti, velikosti, výšky, Měsíce a obtížnosti.
import test from 'node:test';
import assert from 'node:assert/strict';
import { doporucene, skore, POCET } from '../js/jadro/doporuceni.js';
import { mezOblohy, svitMesice } from '../js/jadro/hvezdy.js';

const obj = (klic, mag, velikost, alt, az = 180, druh = 'open_cluster', tezsi = false) => ({ klic, mag, velikost: [velikost], alt, az, druh, tezsi });
const tma = { alt: -20 };

test('jasný velký objekt v pohodlné výšce vede, vysoko u zenitu a nízko nad obzorem ustoupí', () => {
  const plejady = obj('plejady', 1.6, 110, 45), m34 = obj('m34', 5.2, 35, 84), nizko = obj('nizko', 1.6, 110, 18);
  assert.ok(skore(plejady, null) > skore(m34, null));
  assert.ok(skore(plejady, null) > skore(nizko, null));
  assert.equal(skore(obj('pod', 1, 60, 10), null), 0);
  assert.equal(skore({ ...plejady, dalekohled: true }, null), 0);
});

test('těžší objekt a drobný objekt mají menší skóre', () => {
  assert.ok(skore(obj('a', 5.7, 70, 45, 180, 'galaxy'), null) > skore(obj('b', 5.7, 70, 45, 180, 'galaxy', true), null));
  assert.ok(skore(obj('a', 6, 20, 45), null) > skore(obj('b', 6, 4, 45), null));
});

test('svítící Měsíc odsune galaxie a všechno ve své blízkosti', () => {
  const mesic = { alt: 40, az: 180, osvetleni: 0.9 };
  const galaxie = obj('g', 6.9, 27, 45, 90, 'galaxy'), kupa = obj('k', 3.4, 190, 45, 90), m31 = obj('m31', 3.4, 190, 45, 90, 'galaxy');
  assert.ok(skore(m31, mesic) > 0.9 * skore(m31, null));
  assert.ok(skore(galaxie, mesic) < skore(galaxie, null));
  assert.equal(skore(kupa, mesic), skore(kupa, null));
  assert.ok(skore(obj('u', 3.4, 190, 42, 182), mesic) < skore(kupa, mesic));
  assert.equal(skore(galaxie, { ...mesic, alt: -5 }), skore(galaxie, null));
});

test('za světla nic, jinak nejvýš POCET nejlepších sestupně', () => {
  const seznam = Array.from({ length: 20 }, (_, i) => obj(`o${i}`, 3 + i * 0.2, 30, 40));
  assert.deepEqual(doporucene(seznam, { alt: -3 }, null), []);
  const d = doporucene(seznam, tma, null);
  assert.equal(d.length, POCET);
  assert.equal(d[0].klic, 'o0');
  for (let i = 1; i < d.length; i++) assert.ok(d[i - 1].skore >= d[i].skore);
});

test('z města zbudou jen jasné cíle, mapa ubere hvězdy podle oblohy a Měsíce', () => {
  const m81 = obj('m81', 6.9, 27, 45, 180, 'galaxy'), plejady = obj('plejady', 1.6, 110, 45);
  assert.ok(skore(m81, null, 'mesto') < skore(m81, null, 'tmave'));
  assert.equal(skore(plejady, null, 'mesto'), skore(plejady, null, 'tmave'));
  assert.deepEqual(doporucene([m81, plejady], tma, null, 'mesto').map((o) => o.klic), ['plejady']);
  assert.equal(mezOblohy(180), 4.5);
  assert.equal(mezOblohy(180, 'mesto'), 3);
  assert.equal(mezOblohy(10, 'mesto'), 6);
  assert.equal(mezOblohy(10, 'predmesti', svitMesice(30, 1)), 5.5);
  assert.equal(svitMesice(-5, 1), 0);
});
