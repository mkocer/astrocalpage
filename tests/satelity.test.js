// Družice proti Skyfieldu (tests/data/kontrola-satelity.json, ČB, 10.–11. 12. 2026). Dráhy jsou vymyšlené, jen podobné ISS
// a Tchien-kungu, a k ISS je připojený vymyšlený modul; skutečná TLE do repa nepatří.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Efemerida, pozorovatel } from '../js/jadro/efemerida.js';
import { satelityZeSouboru, druziceVCase, prelety, drahaPreletu, hledatDruzici } from '../js/jadro/satelity.js';
import { najdi } from '../js/jadro/objekty.js';

const cti = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const K = cti('data/kontrola-satelity.json');
const efem = new Efemerida(cti('../data/polohy-2026.json'));
const misto = pozorovatel(K.misto.lat, K.misto.lon, K.misto.elev);
const druzice = satelityZeSouboru(K.tle);
const podle = (c) => druzice.find((s) => s.cislo === c);

test('TLE se načte, modul připojený k ISS se vyřadí, ISS a Tchien-kung mají české názvy', () => {
  assert.deepEqual(druzice.map((s) => s.cislo).sort(), [25544, 48274, 99001]);
  assert.equal(podle(25544).nazev, 'ISS');
  assert.equal(podle(48274).nazev, 'Tchien-kung');
  assert.equal(satelityZeSouboru('nesmysl\n1 x\n2 y').length, 0);
  assert.equal(najdi(druzice.map((s) => ({ ...s, hledat: hledatDruzici(s) })), 'zarya')[0].cislo, 25544);
  const radky = K.tle.split('\n');
  radky[2] = radky[2].slice(0, 68) + ((Number(radky[2][68]) + 1) % 10);
  assert.ok(!satelityZeSouboru(radky.join('\n')).some((s) => s.cislo === 25544), 'ISS s vadným kontrolním součtem chybí');
});

test('výška, azimut a vzdálenost jako Skyfield', () => {
  let nejvic = 0;
  for (const b of K.body) {
    const d = druziceVCase(efem, misto, podle(b.cislo), b.cas);
    const dAz = Math.abs(((d.az - b.az + 540) % 360) - 180) * Math.cos(b.alt * Math.PI / 180);
    nejvic = Math.max(nejvic, Math.abs(d.alt - b.alt), dAz);
    assert.ok(Math.abs(d.km - b.km) < 0.5, `vzdálenost ${b.cislo} ${b.cas}: ${d.km} × ${b.km}`);
  }
  assert.ok(nejvic < 0.02, `největší odchylka ${nejvic}°`);
});

test('na Slunci nebo ve stínu jako Skyfield, kromě pár sekund u hrany stínu', () => {
  let jinak = 0;
  for (const b of K.body) if (druziceVCase(efem, misto, podle(b.cislo), b.cas).naSlunci !== b.slunce) jinak++;
  assert.ok(jinak <= 2, `jinak ${jinak} z ${K.body.length}`);
});

test('přelety: východ, nejvyšší bod a západ jako Skyfield do pár sekund', () => {
  const od = Date.UTC(2026, 11, 10, 12) / 1000, do_ = od + 86400;
  for (const c of new Set(K.prelety.map((p) => p.cislo))) {
    const moje = prelety(efem, misto, podle(c), od, do_), jeho = K.prelety.filter((p) => p.cislo === c);
    const vychody = jeho.filter((p) => p.udalost === 0 && p.cas > od + 1), vrcholy = jeho.filter((p) => p.udalost === 1);
    assert.equal(moje.filter((p) => p.od > od).length, vychody.length, `počet přeletů ${c}`);
    for (const v of vychody) assert.ok(moje.some((p) => Math.abs(p.od - v.cas) < 3), `východ ${c} ${v.cas}`);
    for (const v of vrcholy) {
      const p = moje.find((x) => Math.abs(x.vrchol.cas - v.cas) < 10);
      assert.ok(p && Math.abs(p.vrchol.alt - v.alt) < 0.1, `vrchol ${c} ${v.cas}`);
    }
  }
});

test('viditelná část přeletu je na Slunci, ve tmě a nad mezí; dráha jde od východu k západu', () => {
  const od = Date.UTC(2026, 11, 10, 12) / 1000, iss = podle(25544);
  const p = prelety(efem, misto, iss, od, od + 3 * 86400);
  assert.ok(p.filter((x) => x.viditelne.length).length >= 2, 'za tři dny aspoň dva viditelné přelety');
  for (const x of p) for (const [a, b] of x.viditelne) {
    for (const t of [a, (a + b) / 2, b]) {
      const d = druziceVCase(efem, misto, iss, t);
      assert.ok(d.naSlunci && d.alt >= 10 && efem.poloha(misto, 'sun', t).alt < -6);
    }
  }
  for (const x of p.filter((y) => y.viditelne.length)) {
    assert.equal(x.zacatek.cas, x.viditelne[0][0]);
    assert.equal(x.konec.cas, x.viditelne.at(-1)[1]);
    assert.ok(x.nejvys.alt >= x.zacatek.alt && x.nejvys.alt >= x.konec.alt && x.nejvys.alt <= x.vrchol.alt + 0.01);
  }
  const vidi = p.find((x) => x.viditelne.length);
  assert.ok(vidi.mag < 2 && vidi.mag > -5, `jasnost ISS ${vidi.mag}`);
  assert.ok(prelety(efem, misto, podle(99001), od, od + 3 * 86400).every((x) => x.mag === null), 'bez standardní jasnosti není odhad');
  const draha = drahaPreletu(efem, misto, iss, p.find((x) => x.od > od));   // první celý přelet, ne oříznutý začátkem intervalu
  assert.ok(Math.abs(draha[0].alt) < 0.2 && Math.abs(draha.at(-1).alt) < 0.2);
});
