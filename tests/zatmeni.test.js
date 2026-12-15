// Místní průběh zatmění Slunce proti astrocalu (kontrola-ROK.json, solar_eclipses) a zatmění z jevů.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Efemerida, pozorovatel } from '../js/jadro/efemerida.js';
import { mistniZatmeni, zatmeniZeSouboru, zakryti } from '../js/jadro/zatmeni.js';

const cti = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url)));

test('zakrytá plocha: mimo, uvnitř a půl na půl', () => {
  assert.equal(zakryti(3, 1, 1), 0);
  assert.equal(zakryti(0, 1, 1.02), 1);
  assert.ok(Math.abs(zakryti(0, 1, 0.9) - 0.81) < 1e-12);
  assert.ok(Math.abs(zakryti(1, 1, 1) - 0.391) < 0.001);
});

for (const rok of [2026, 2027, 2035]) {
  test(`místní zatmění Slunce ${rok} jako v astrocalu`, () => {
    const efem = new Efemerida(cti(`data/polohy-${rok}.json`));
    const zatmeni = zatmeniZeSouboru([cti(`data/jevy-${rok}.json`)]).filter((z) => z.teleso === 'sun');
    let pocet = 0;
    for (const p of cti(`tests/data/kontrola-${rok}.json`).places) {
      const m = pozorovatel(p.lat, p.lon, p.elevation_m);
      const spocteno = zatmeni.map((z) => mistniZatmeni(efem, m, z.cas)).filter(Boolean);
      assert.equal(spocteno.length, p.solar_eclipses.length, p.name);
      for (const [z, k] of spocteno.map((z, i) => [z, p.solar_eclipses[i]])) {
        const kde = `${p.name} ${new Date(k.time * 1000).toISOString()}`;
        assert.ok(Math.abs(z.cas - k.time) < 5, `${kde}: maximum ${z.cas - k.time} s`);
        assert.ok(Math.abs(z.c1 - k.c1) < 8 && Math.abs(z.c4 - k.c4) < 8, `${kde}: kontakty ${z.c1 - k.c1}, ${z.c4 - k.c4} s`);
        assert.ok(Math.abs(z.velikost - k.magnitude) < 0.001, `${kde}: velikost ${z.velikost} × ${k.magnitude}`);
        assert.ok(Math.abs(z.zakryti - k.obscuration) < 0.001, `${kde}: zakrytí ${z.zakryti} × ${k.obscuration}`);
        assert.ok(Math.abs(z.vyska - k.alt) < 0.02, `${kde}: výška ${z.vyska} × ${k.alt}`);
        assert.equal(Boolean(z.c2), Boolean(k.c2), kde);
        if (k.c2) assert.ok(Math.abs(z.c2 - k.c2) < 5 && Math.abs(z.c3 - k.c3) < 5, `${kde}: úplná fáze ${z.c2 - k.c2}, ${z.c3 - k.c3} s`);
        pocet++;
      }
    }
    assert.ok(pocet > 0);
  });
}

test('zatmění ze všech let podle času, u Měsíce kontakty v sekundách', () => {
  const z = zatmeniZeSouboru([2026, 2025].map((r) => cti(`data/jevy-${r}.json`)));
  assert.equal(z.length, 8);
  assert.ok(z.every((x, i) => !i || z[i - 1].cas <= x.cas));
  const m = z.find((x) => x.teleso === 'moon' && x.druh === 'total');
  assert.ok(m.kontakty.u2 > m.kontakty.u1 && m.kontakty.u2 < m.cas && m.velikost > 1);
});

test('zatmění viditelná z Českých Budějovic v roce 2026 a jejich věty', async () => {
  const { zatmeniNoci } = await import('../js/jadro/zatmeni.js');
  const { zatmeniVeta } = await import('../js/jadro/popis.js');
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  const od = Date.parse('2026-01-01T11:00:00Z') / 1000;
  const vety = zatmeniNoci(efem, pozorovatel(48.97891, 14.47779, 387), od, od + 364 * 86400, zatmeniZeSouboru([cti('data/jevy-2026.json')]))
    .map((z) => zatmeniVeta(z, 'Europe/Prague'));
  // prstencové 17. 2. a úplné zatmění Měsíce 3. 3. odsud vidět nejsou
  assert.deepEqual(vety, [
    'Částečné zatmění Slunce: začátek 19:21, maximum 20:13 (zakryto 87 % plochy Slunce), Slunce zapadne ještě v zatmění. Do Slunce se ani při zatmění nedívejte bez certifikovaného slunečního filtru.',
    'Částečné zatmění Měsíce: do stínu vstoupí 4:34, maximum 6:13 (ve stínu 93 % průměru), ze stínu vystoupí 7:52. Měsíc zapadne, než zatmění skončí.',
  ]);
});
