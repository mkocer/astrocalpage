// Měsíce a fyzikální údaje planet proti JPL Horizons. Spuštění: node --test tests/*.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Efemerida, RAD } from '../js/jadro/efemerida.js';
import { mesicePlanety, MESICE } from '../js/jadro/mesice.js';
import { fyzika } from '../js/jadro/planety.js';

const cti = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url)));
const kontrola = cti('tests/data/kontrola-mesice-planet.json');
const efem = {};
const tabulka = (cas) => {
  const rok = new Date(cas * 1000).getUTCFullYear();
  return (efem[rok] ??= new Efemerida(cti(`data/polohy-${rok}.json`)));
};
const radec = ([x, y, z]) => [Math.atan2(y, x), Math.asin(z / Math.hypot(x, y, z))];
const rozdilUhlu = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

test('měsíce Jupiteru a Saturnu sedí s Horizons do 2″', () => {
  kontrola.times.forEach((cas, i) => {
    for (const planeta of Object.keys(MESICE)) {
      const v = tabulka(cas).geocentricky(planeta, cas), [a0, d0] = radec(v);
      for (const m of mesicePlanety(planeta, cas, v)) {
        const [a, d] = radec(m.v), [vychod, sever] = kontrola.moons[m.klic][i];
        const dx = ((a - a0 + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * Math.cos(d0) / RAD * 3600, dy = (d - d0) / RAD * 3600;
        assert.ok(Math.hypot(dx - vychod, dy - sever) < 2, `${m.klic} ${new Date(cas * 1000).toISOString()}: ${dx.toFixed(1)} ${dy.toFixed(1)} proti ${vychod} ${sever}`);
      }
    }
  });
  assert.equal(MESICE.jupiter.length, 4);
  assert.deepEqual(mesicePlanety('mars', 1.8e9, [1e8, 0, 0]), []);
});

test('průměr, fáze, osa a centrální poledník planet sedí s Horizons', () => {
  kontrola.times.forEach((cas, i) => {
    for (const [planeta, radky] of Object.entries(kontrola.planets)) {
      const e = tabulka(cas), f = fyzika(planeta, e.geocentricky(planeta, cas), e.geocentricky('sun', cas), cas);
      const [illu, prumer, delka, sirka, osa, , sto] = radky[i], kde = `${planeta} ${new Date(cas * 1000).toISOString()}`;
      assert.ok(Math.abs(f.osvetleni * 100 - illu) < 0.2, `${kde} osvětlení ${f.osvetleni * 100} proti ${illu}`);
      assert.ok(Math.abs(f.prumer / prumer - 1) < 0.003, `${kde} průměr ${f.prumer} proti ${prumer}`);
      assert.ok(Math.abs(f.fazovyUhel - sto) < 0.05, `${kde} fázový úhel ${f.fazovyUhel} proti ${sto}`);
      if (planeta === 'venus') continue;
      // Horizons udává planetografickou šířku, fyzika() planetocentrickou (pro Saturn je to sklon prstenců)
      const grafska = Math.atan(Math.tan(f.sirka * RAD) / (1 - f.zplosteni) ** 2) / RAD;
      assert.ok(Math.abs(grafska - sirka) < 0.5, `${kde} šířka ${grafska} proti ${sirka}`);
      assert.ok(rozdilUhlu(f.osa, osa) < 0.5, `${kde} osa ${f.osa} proti ${osa}`);
      if (planeta === 'mars') assert.ok(rozdilUhlu(f.delka, delka) < 1, `${kde} poledník ${f.delka} proti ${delka}`);
    }
  });
});
