import { test } from 'node:test';
import assert from 'node:assert/strict';
import { krajina } from '../js/kresba/krajina.js';

test('krajina na obzoru je nízká a má Kleť, Krumlov i Černou věž', () => {
  const vrstvy = krajina();
  assert.equal(vrstvy.length, 3);
  const vyska = (p, od, do_) => Math.max(...p.filter(([az]) => az >= od && az <= do_).map(([, h]) => h));
  for (const p of vrstvy) {
    for (let i = 1; i < p.length; i++) assert.ok(p[i][0] >= p[i - 1][0], 'azimuty jdou po sobě');
    assert.equal(p[p.length - 1][0], 360, 'profil uzavírá kruh');
    assert.ok(p.every(([az, h]) => az >= 0 && az <= 360 && h > 0 && h < 5), 'výšky nad obzorem do 5°');
  }
  const [daleko, , blizko] = vrstvy;
  assert.ok(vyska(daleko, 240, 250) > 3, 'Kleť vyčnívá');
  assert.ok(vyska(blizko, 204, 206) > 3.5, 'zámecká věž');
  assert.ok(vyska(blizko, 149, 151) > 3.3, 'Černá věž');
  assert.ok(vyska(blizko, 0, 100) < 1.5, 'jinde jen les a pole');
});
