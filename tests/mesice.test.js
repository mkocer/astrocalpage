// Měsíce Jupiteru a Titan proti JPL Horizons. Spuštění: node --test tests/*.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Efemerida, RAD } from '../js/jadro/efemerida.js';
import { mesicePlanety, MESICE } from '../js/jadro/mesice.js';

const cti = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url)));
const kontrola = cti('tests/data/kontrola-mesice-planet.json');
const efem = {};
const tabulka = (cas) => {
  const rok = new Date(cas * 1000).getUTCFullYear();
  return (efem[rok] ??= new Efemerida(cti(`data/polohy-${rok}.json`)));
};
const radec = ([x, y, z]) => [Math.atan2(y, x), Math.asin(z / Math.hypot(x, y, z))];

test('měsíce Jupiteru a Titan sedí s Horizons do 15″', () => {
  let nejvic = 0;
  kontrola.times.forEach((cas, i) => {
    for (const [planeta, seznam] of Object.entries(MESICE)) {
      const v = tabulka(cas).geocentricky(planeta, cas), [a0, d0] = radec(v);
      for (const m of mesicePlanety(planeta, cas, v)) {
        const [a, d] = radec(m.v), [vychod, sever] = kontrola.moons[m.klic][i];
        const dx = ((a - a0 + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * Math.cos(d0) / RAD * 3600, dy = (d - d0) / RAD * 3600;
        const chyba = Math.hypot(dx - vychod, dy - sever);
        nejvic = Math.max(nejvic, chyba);
        assert.ok(chyba < 15, `${m.klic} ${new Date(cas * 1000).toISOString()}: ${dx.toFixed(1)} ${dy.toFixed(1)} proti ${vychod} ${sever}`);
      }
      assert.equal(seznam.length, planeta === 'jupiter' ? 4 : 1);
    }
  });
  assert.ok(nejvic > 0);
});

test('mimo Jupiter a Saturn žádné měsíce', () => {
  assert.deepEqual(mesicePlanety('mars', 1.8e9, [1e8, 0, 0]), []);
});
