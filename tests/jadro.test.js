// Výpočet na webu proti výsledkům Skyfieldu z astrocalu. Spuštění: node --test tests/*.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Efemerida, RAD, pozorovatel, smerNaObloze } from '../js/jadro/efemerida.js';
import { pruchody, useky, prunik } from '../js/jadro/pruchody.js';
import { mistni, poledne, posunDen, denVecera, hodiny, popisDne, posunPasma, doIso, zIso, naHodinach } from '../js/jadro/cas.js';
import { nadMezi, obzorMesice, vecer, castDne, pozorovani, prubeh, naObzoru, TELESA, VZDALENE } from '../js/jadro/vecer.js';
import { shrnuti, soumraky, zbyva, udajeMesice, obzorText, stupne, azimut, magnituda, hodinovyUhel, deklinace, vzdalenost, vzdalenostSlunce } from '../js/jadro/popis.js';
import { obceCr, mestaEvropy, normalizuj, hledej, nejblizsi, zeSouradnic, cislo, platneMisto, souradniceZTextu } from '../js/jadro/mista.js';
import { objekty, bod, najdi, odstup, velikostText, vSouhvezdi, dvojhvezdaText } from '../js/jadro/objekty.js';
import { pas } from '../js/kresba/pas.js';
import { BARVY, symbol, nastavFaziMesice, tahSymbolu } from '../js/kresba/symboly.js';
import { AU, drahaKomety, kometyZeSouboru, kometa, kometaNoci, hledatKometu } from '../js/jadro/komety.js';
import { cifernik, rozmisti } from '../js/kresba/cifernik.js';
import { katalog, naDatum, caryZeSouboru, obzorovy, vyskaAzimut, zVyskyAzimutu, promitani, mezPole, polomerHvezdy, kruzniceVysky, hraniceZeSouboru, bodVSouhvezdi, souhvezdiBodu, magnetickaDeklinace, mlecnaZeSouboru, stupenMlecneDrahy, smerTelefonu, alfaKSeveru, vyhladSmer, skupinaBarvy, BARVY_HVEZD } from '../js/jadro/hvezdy.js';
import { ROKY } from '../js/data.js';

const cti = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url)));
const pravidla = cti('data/pravidla.json');
const CB = { lat: 48.97891, lon: 14.47779, elevation_m: 387, tz: 'Europe/Prague' };
const iso = (s) => Date.parse(s) / 1000;

for (const rok of [2026, 2027, 2035]) {
  const efem = new Efemerida(cti(`data/polohy-${rok}.json`));
  const kontrola = cti(`tests/data/kontrola-${rok}.json`);

  test(`${rok}: výšky a azimuty do 0,6″, těsně u Slunce do 2″`, () => {
    let n = 0;
    for (const p of kontrola.places) {
      const m = pozorovatel(p.lat, p.lon, p.elevation_m);
      for (const k of [...TELESA, ...VZDALENE]) p.times.forEach((t, i) => {
        const [alt, az] = p.altaz[k][i], q = efem.poloha(m, k, t);
        const dAz = ((q.az - az + 540) % 360 - 180) * Math.cos(alt * RAD) * 3600;
        // do 1° od Slunce se světlo planety ohýbá až o 2″ a denní tabulka to nezachytí; vidět tam stejně není
        const mez = k !== 'sun' && k !== 'moon' && odstup(q, efem.poloha(m, 'sun', t)) < 1 ? 2 : 0.6;
        assert.ok(Math.abs(q.alt - alt) * 3600 < mez && Math.abs(dAz) < mez, `${p.name} ${k} ${t}`);
        n++;
      });
    }
    assert.equal(n, 9 * 9 * 40);
  });

  test(`${rok}: průchody mezními výškami do 0,5 s a všechny`, () => {
    let n = 0;
    for (const p of kontrola.places) {
      const m = pozorovatel(p.lat, p.lon, p.elevation_m);
      for (const noc of p.nights) for (const [druh, vzor] of Object.entries(noc.crossings)) {
        const [k, mez] = druh === 'moonrise_moonset' ? ['moon', obzorMesice(pravidla)]
          : druh === 'sunrise_sunset' ? ['sun', pravidla.sun.rise_set]
          : druh in pravidla.sun ? ['sun', pravidla.sun[druh]]
          : [druh, pravidla.planets.min_altitude];
        const v = pruchody(nadMezi(efem, m, k, mez), noc.from, noc.from + noc.hours * 3600);
        const kde = `${p.name} ${druh} ${new Date(noc.from * 1000).toISOString()}`;
        assert.deepEqual(v.map((q) => Number(q.vzhuru)), vzor.map((q) => q[1]), kde);
        v.forEach((q, i) => assert.ok(Math.abs(q.cas - vzor[i][0]) < 0.5, kde));
        n += v.length;
      }
    }
    assert.ok(n > 1500, `jen ${n} průchodů`);
  });

  test(`${rok}: osvětlení Měsíce odpovídá fázím`, () => {
    for (const f of cti(`data/jevy-${rok}.json`).moon_phases) {
      const t = iso(f.time), o = efem.mesic(t).osvetleni;
      const cil = { new: 0, first_quarter: 0.5, full: 1, last_quarter: 0.5 }[f.phase];
      assert.ok(Math.abs(o - cil) < 0.01, `${f.time} ${f.phase} ${o}`);
      const pred = efem.mesic(t - 3600).dorusta, po = efem.mesic(t + 3600).dorusta;
      const vzor = { new: [false, true], first_quarter: [true, true], full: [true, false], last_quarter: [false, false] };
      assert.deepEqual([pred, po], vzor[f.phase], f.time);
    }
  });
}

test('mimo tabulku se nepočítá', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  assert.throws(() => efem.poloha(pozorovatel(50, 15), 'sun', iso('2027-06-01T00:00Z')), RangeError);
  assert.throws(() => new Efemerida({ format: 99 }));
});

test('krátké překročení uvnitř kroku se neztratí', () => {
  const f = (t) => 1 - ((t - 1300) / 60) ** 2;   // kladná jen dvě minuty
  const v = useky(f, 0, 3600);
  assert.equal(v.length, 1);
  assert.ok(Math.abs(v[0][0] - 1240) < 0.01 && Math.abs(v[0][1] - 1360) < 0.01);
  assert.deepEqual(prunik([[0, 10], [20, 30]], [[5, 25]]), [[5, 10], [20, 25]]);
});

test('místní čas a změna času', () => {
  const tz = 'Europe/Prague', d = (rok, mesic, den) => ({ rok, mesic, den });
  assert.equal(poledne(d(2026, 12, 20), tz), iso('2026-12-20T11:00Z'));
  assert.equal(poledne(d(2026, 7, 1), tz), iso('2026-07-01T10:00Z'));
  assert.equal(poledne(d(2026, 3, 29), tz) - poledne(d(2026, 3, 28), tz), 23 * 3600);
  assert.equal(poledne(d(2026, 10, 25), tz) - poledne(d(2026, 10, 24), tz), 25 * 3600);
  assert.deepEqual(posunDen(d(2026, 12, 31), 1), d(2027, 1, 1));
  assert.deepEqual(denVecera(iso('2027-01-01T02:00Z'), tz), d(2026, 12, 31));
  assert.deepEqual(denVecera(iso('2027-01-01T11:00Z'), tz), d(2027, 1, 1));
  assert.equal(hodiny(iso('2026-12-20T23:04:40Z'), tz), '0:05');
  assert.equal(mistni(iso('2026-12-20T12:00Z'), 'Atlantic/Reykjavik').h, 12);
  assert.equal(popisDne(d(2026, 12, 20)), 'ne 20. 12. 2026');
});

test('večer 20. 12. 2026 v Českých Budějovicích', () => {
  const v = vecer(new Efemerida(cti('data/polohy-2026.json')), pravidla, CB, { rok: 2026, mesic: 12, den: 20 });
  // hodnoty z tištěného kalendáře (astrocal 2026/27)
  const sedi = (cas, vzor) => assert.ok(Math.abs(cas - iso(`2026-12-${vzor}+01:00`)) <= 1, vzor);
  sedi(v.slunce.podObzorem[0][0], '20T16:06:31');
  sedi(v.slunce.podObzorem[0][1], '21T07:53:17');
  sedi(v.slunce.noc[0][0], '20T18:03:10');
  sedi(v.slunce.noc[0][1], '21T05:56:37');
  sedi(v.mesic.nadObzorem[0][0], '20T12:52:07');
  sedi(v.mesic.nadObzorem[0][1], '21T04:52:45');
  sedi(v.telesa.jupiter.nad[0], '20T22:01:46');
  sedi(v.telesa.jupiter.nad[1], '21T10:00:20');
  sedi(v.telesa.saturn.nad[1], '20T23:40:13');
  sedi(v.telesa.venus.nad[0], '21T04:58:30');
  assert.deepEqual(v.telesa.mercury.viditelna, []);
  assert.ok(Math.abs(v.mesic.osvetleni - 0.862) < 0.002);
  assert.ok(v.mesic.dorusta && v.mesic.osvetleni > 0.5);
});

test('polární den a noc', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  const tromso = { lat: 69.65, lon: 18.96, elevation_m: 10, tz: 'Europe/Oslo' };
  const leto = vecer(efem, pravidla, tromso, { rok: 2026, mesic: 6, den: 21 });
  assert.deepEqual(leto.slunce.podObzorem, []);
  assert.ok(Object.values(leto.telesa).every((t) => t.viditelna.length === 0));
  const zima = vecer(efem, pravidla, tromso, { rok: 2026, mesic: 12, den: 21 });
  assert.deepEqual(zima.slunce.podObzorem, [[zima.od, zima.do]]);
  assert.equal(zima.slunce.noc.length, 1);
});

test('všechny večery roku projdou, i na krajích tabulky', () => {
  for (const rok of ROKY) {
    const efem = new Efemerida(cti(`data/polohy-${rok}.json`));
    for (let i = 0; i < 365; i += 7) vecer(efem, pravidla, CB, posunDen({ rok, mesic: 1, den: 1 }, i));
    vecer(efem, pravidla, CB, { rok, mesic: 12, den: 31 });
  }
});

test('slovní shrnutí', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  const vety = (misto, mesic, den) => shrnuti(vecer(efem, pravidla, misto, { rok: 2026, mesic, den }), pravidla.names, misto.tz)
    .join(' ').replace(/\u00a0/g, ' ').replace(/\u2060/g, '');
  assert.equal(vety(CB, 12, 20), 'Tma 18:03–5:57. Slunce je pod obzorem 16:07–7:53. '
    + 'Měsíc svítí do 4:53, osvětlení 86 %, dorůstá. '
    + 'Planety nad 10°: Saturn do 23:40, Jupiter od 22:02, Mars od 22:56, Venuše od 4:59.');
  assert.match(vety(CB, 6, 21), /^Úplná tma nenastane, nejtemněji je v 1:0\d \(Slunce 17,6° pod obzorem\)/);
  const tromso = { lat: 69.65, lon: 18.96, elevation_m: 10, tz: 'Europe/Oslo' };
  assert.equal(vety(tromso, 6, 21), 'Slunce nezapadá.');
  assert.match(vety(tromso, 12, 21), /Slunce nevychází\./);
});

test('zápis čísel a rozestup symbolů', () => {
  assert.equal(stupne(-0.4), '0°');
  assert.equal(stupne(-48.2), '−48°');
  assert.equal(azimut(359.7), '0°');
  assert.equal(magnituda(-2.34), '−2,3 mag');
  assert.equal(magnituda(0.04), '0,0 mag');
  const v = rozmisti([359, 1, 2, 180], 15).map((u) => (u + 360) % 360).sort((a, b) => a - b);
  v.forEach((u, i) => assert.ok(((v[(i + 1) % 4] - u + 360) % 360) > 14.9));
});

test('rektascenze, deklinace a hvězdný čas dávají stejnou výšku a azimut', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  const m = pozorovatel(CB.lat, CB.lon, CB.elevation_m);
  for (let t = iso('2026-01-05T00:00Z'); t < iso('2026-12-30T00:00Z'); t += 86400 * 17 + 5000) for (const k of TELESA) {
    const p = efem.poloha(m, k, t), h = (efem.mistniHvezdnyCas(m, t) - p.ra) * 15 * RAD, d = p.dec * RAD, f = CB.lat * RAD;
    const alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(h)) / RAD;
    const az = (Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(f) - Math.tan(d) * Math.cos(f)) / RAD + 180 + 360) % 360;
    assert.ok(Math.abs(alt - p.alt) < 1e-9 && Math.abs((az - p.az + 540) % 360 - 180) < 1e-6);
  }
});

test('opozice Jupiteru leží v protilehlé rektascenzi než Slunce', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json')), m = pozorovatel(CB.lat, CB.lon, CB.elevation_m);
  const o = cti('data/jevy-2026.json').planets.find((p) => p.key === 'jupiter').sun_events.find((e) => e.kind === 'opposition');
  const t = iso(o.time), d = (efem.poloha(m, 'jupiter', t).ra - efem.poloha(m, 'sun', t).ra + 24) % 24;
  assert.ok(Math.abs(d - 12) < 0.1);
});

test('natočení osvětleného okraje Měsíce', () => {
  assert.ok(Math.abs(smerNaObloze({ alt: 30, az: 180 }, { alt: 60, az: 180 })) < 1e-9);          // přímo nad
  assert.ok(Math.abs(Math.abs(smerNaObloze({ alt: 30, az: 180 }, { alt: 0, az: 180 })) - 180) < 1e-9);   // přímo pod
  assert.ok(smerNaObloze({ alt: 30, az: 180 }, { alt: 30, az: 190 }) > 0);                       // vpravo
  // dorůstající Měsíc večer svítí doprava dolů, k zapadlému Slunci
  const efem = new Efemerida(cti('data/polohy-2026.json')), m = pozorovatel(CB.lat, CB.lon, CB.elevation_m);
  const t = iso('2026-12-17T17:00Z'), u = smerNaObloze(efem.poloha(m, 'moon', t), efem.poloha(m, 'sun', t));
  assert.ok(efem.mesic(t).dorusta && u > 60 && u < 170, `úhel ${u}`);
});

test('zápis rektascenze, deklinace a vzdálenosti, rozestup v mezích', () => {
  assert.equal(hodinovyUhel(4.1333), '4h 08m');
  assert.equal(hodinovyUhel(23.9999), '0h 00m');
  assert.equal(deklinace(-5.25), '−5,3°');
  assert.equal(deklinace(0.01), '0,0°');
  assert.equal(vzdalenost(384400), '384 tis. km');
  assert.equal(vzdalenost(149597870.7 * 4.237), '4,24 au');
  const v = rozmisti([-5, -5, -6, -100], 10, [-176, -4]).sort((a, b) => a - b);
  assert.ok(v[0] >= -176 && v[3] <= -4);
  for (let i = 1; i < 4; i++) assert.ok(v[i] - v[i - 1] > 9.8);
});

test('východ, kulminace a západ', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  const v = vecer(efem, pravidla, CB, { rok: 2026, mesic: 12, den: 20 });
  const m = v.telesa.moon.nadObzorem;
  assert.ok(Math.abs(m[0] - iso('2026-12-20T12:52:07+01:00')) <= 1 && Math.abs(m[1] - iso('2026-12-21T04:52:45+01:00')) <= 1);
  // pravé poledne a polední výška z kalendáře astrocal
  const s = v.telesa.sun.kulminace;
  assert.ok(Math.abs(s.cas - iso('2026-12-20T11:59:38+01:00')) < 60 && Math.abs(s.alt - 17.59) < 0.02);
  for (const k of ['mercury', 'venus', 'mars', 'jupiter', 'saturn']) {
    const { nadObzorem: [a, b], kulminace: n } = v.telesa[k];
    assert.ok(a < n.cas && n.cas < b);
    assert.ok(Math.abs(efem.poloha(v.misto, k, n.cas).az - 180) < 0.5, k);
  }
  assert.deepEqual(soumraky(v, CB.tz).map((r) => r.slice(1)),
    [['16:07', '7:53'], ['16:44', '7:16'], ['17:25', '6:35'], ['18:03', '5:57']]);
  const tromso = { lat: 69.65, lon: 18.96, elevation_m: 10, tz: 'Europe/Oslo' };
  const leto = vecer(efem, pravidla, tromso, { rok: 2026, mesic: 6, den: 21 });
  assert.deepEqual(leto.telesa.sun.nadObzorem, [null, null]);
  assert.ok(Math.abs(leto.telesa.sun.kulminace.alt - 43.8) < 0.2);
  const zima = vecer(efem, pravidla, tromso, { rok: 2026, mesic: 12, den: 21 });
  assert.equal(zima.telesa.sun.nadObzorem, null);
  assert.equal(zima.telesa.sun.kulminace, null);
});

test('hledání míst', () => {
  const cr = obceCr(cti('data/mista-cr.json'));
  const staty = new Intl.DisplayNames('cs', { type: 'region' });
  const eu = mestaEvropy(cti('data/mista-evropa.json'), (k) => staty.of(k));
  const prvni = (t) => hledej([cr, eu], t)[0]?.name;
  assert.equal(normalizuj('  Łódź, Tromsø-İzmir ß '), 'lodz tromso izmir ss');
  assert.equal(prvni('ceske bud'), 'České Budějovice');
  assert.equal(prvni('praha'), 'Praha');
  assert.equal(prvni('CHVALŠINY'), 'Chvalšiny');
  assert.equal(prvni('wien'), 'Vídeň');
  assert.equal(prvni('tromso'), 'Tromsø');
  assert.equal(prvni('xyzxyz'), undefined);
  assert.deepEqual(hledej([cr, eu], '  '), []);
  // stejnojmenné obce v jednom okrese jdou rozlišit
  const b = hledej([cr], 'březina', 50).filter((m) => m.name === 'Březina').map((m) => m.kde);
  assert.equal(new Set(b).size, b.length);
  assert.ok([...cr, ...eu].every(platneMisto));
});

test('místo ze souřadnic', () => {
  const cr = obceCr(cti('data/mista-cr.json')), eu = mestaEvropy(cti('data/mista-evropa.json'), (k) => k);
  const z = (lat, lon, vyska) => zeSouradnic([cr, eu], { lat, lon, vyska }, 'GPS', 'Europe/Prague');
  assert.equal(nejblizsi([cr, eu], 48.8545, 14.211).misto.name, 'Chvalšiny');
  assert.equal(z(48.8545, 14.211).name, 'Chvalšiny (GPS)');
  assert.equal(z(48.8545, 14.211, 700).elevation_m, 700);
  assert.equal(z(64.14, -21.9).tz, 'Atlantic/Reykjavik');
  const more = z(45, -30);
  assert.ok(more.pasmoOdhad && more.tz === 'Europe/Prague' && more.elevation_m === 0 && platneMisto(more));
  assert.equal(nejblizsi([], 50, 15).misto, null);
  assert.ok(platneMisto(zeSouradnic([], { lat: 50, lon: 15 }, 'GPS', 'Europe/Prague')));
  assert.equal(cislo('48,85', -90, 90), 48.85);
  assert.equal(cislo('−9.14°', -180, 180), -9.14);
  for (const s of ['', '95', 'abc', '4 8']) assert.equal(cislo(s, -90, 90), null);
  assert.ok(!platneMisto(null) && !platneMisto({ name: 'x', lat: 1, lon: 1, elevation_m: 0, tz: 'Nic/Nikde' }));
  assert.equal(posunPasma(iso('2026-07-01T00:00Z'), 'Europe/Prague'), 120);
});

test('kolik zbývá do rána a do večera', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  const text = (misto, v, t) => zbyva(pozorovani(v, iso(t)), iso(t), misto.tz);
  const v = vecer(efem, pravidla, CB, { rok: 2026, mesic: 12, den: 20 });
  assert.deepEqual(text(CB, v, '2026-12-20T13:30+01:00'), ['do večera zbývá', '3 h 14 min', '16:44']);
  assert.deepEqual(text(CB, v, '2026-12-20T22:30+01:00'), ['do rána zbývá', '8 h 46 min', '7:16']);
  assert.deepEqual(text(CB, v, '2026-12-21T07:00+01:00'), ['do rána zbývá', '16 min', '7:16']);
  // dopoledne se počítá do následujícího večera (kalendář 21. 12.: 16:44:25)
  assert.deepEqual(text(CB, v, '2026-12-21T10:00+01:00'), ['do večera zbývá', '6 h 44 min', '16:44']);
  // změna času: 24. 10. ve 23:00 zbývá o hodinu víc, než ukazuje rozdíl na hodinách
  const z = vecer(efem, pravidla, CB, { rok: 2026, mesic: 10, den: 24 });
  const [, doba, rano] = text(CB, z, '2026-10-24T23:00+02:00');
  const [h, m] = rano.split(':').map(Number);
  assert.equal(doba, `${h + 2} h ${m} min`);
  const tromso = { lat: 69.65, lon: 18.96, elevation_m: 10, tz: 'Europe/Oslo' };
  const leto = vecer(efem, pravidla, tromso, { rok: 2026, mesic: 6, den: 21 });
  assert.equal(text(tromso, leto, '2026-06-21T23:00+02:00')[0], 'Dnes se dost nesetmí.');
  const sever = { lat: 85, lon: 15, elevation_m: 0, tz: 'Europe/Oslo' };
  const zima = vecer(efem, pravidla, sever, { rok: 2026, mesic: 12, den: 21 });
  assert.equal(text(sever, zima, '2026-12-21T15:00+01:00')[0], 'Pozorovat se dá celý den.');
});

test('část dne odpovídá výšce Slunce a Měsíci', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json')), S = pravidla.sun, videne = new Set();
  for (const den of [8, 20]) {
    const v = vecer(efem, pravidla, CB, { rok: 2026, mesic: 12, den });
    for (let t = v.od; t < v.do; t += 600) {
      const { alt } = efem.poloha(v.misto, 'sun', t), cast = castDne(v, t);
      const mesic = v.mesic.nadObzorem.some(([a, b]) => t >= a && t <= b);
      assert.equal(cast, alt >= S.rise_set ? 'den' : alt >= S.civil ? 'obcansky' : alt >= S.nautical ? 'nauticky'
        : alt >= S.astronomical ? 'astronomicky' : mesic ? 'mesicnoc' : 'noc');
      videne.add(cast);
    }
  }
  assert.equal(videne.size, 6);
});

test('pevný bod na obloze: Polárka, Sirius a jižní hvězda', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  const v = vecer(efem, pravidla, CB, { rok: 2026, mesic: 12, den: 20 });
  const t = iso('2026-12-20T22:30+01:00');
  // Polárka je do 0,7° od pólu, jehož výška se rovná zeměpisné šířce
  const polarka = { ra: 3.08, dec: 89.37 }, p = efem.poloha(v.misto, polarka, t);
  assert.ok(Math.abs(p.alt - CB.lat) < 0.7 && Math.abs((p.az + 180) % 360 - 180) < 1.1);
  assert.equal(p.km, null);
  assert.deepEqual(naObzoru(efem, pravidla, v.misto, polarka, t), { nad: true, zmena: null });
  assert.deepEqual(prubeh(efem, pravidla, v, polarka).nadObzorem, [null, null]);
  // nejvyšší poloha je 90° − šířka + deklinace, na jihu a v hvězdném čase rovném rektascenzi
  const sirius = { ra: 6.773, dec: -16.75 }, s = prubeh(efem, pravidla, v, sirius);
  assert.ok(Math.abs(s.kulminace.alt - (90 - CB.lat + sirius.dec)) < 0.01);
  assert.ok(Math.abs(efem.mistniHvezdnyCas(v.misto, s.kulminace.cas) - sirius.ra) < 0.02);
  assert.ok(s.nadObzorem[0] < s.kulminace.cas && s.kulminace.cas < s.nadObzorem[1] && s.viditelna.length === 1);
  const jizni = { ra: 6.4, dec: -60 };
  assert.equal(prubeh(efem, pravidla, v, jizni).nadObzorem, null);
  assert.equal(obzorText(naObzoru(efem, pravidla, v.misto, jizni, t), CB.tz), 'nevychází');
});

test('příští východ nebo západ od nastaveného času', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json')), m = pozorovatel(CB.lat, CB.lon, CB.elevation_m);
  const text = (k, t) => obzorText(naObzoru(efem, pravidla, m, k, iso(t)), CB.tz);
  assert.equal(text('moon', '2026-12-20T22:30+01:00'), 'zapadá 4:53');
  assert.equal(text('sun', '2026-12-20T22:30+01:00'), 'vychází 7:53');
  assert.equal(text('moon', '2026-12-21T06:00+01:00'), 'vychází 13:22');
});

test('hvězdy a objekty: polohy do 60″ od Skyfieldu', () => {
  const seznam = objekty(cti('data/objekty.json'));
  for (const rok of [2026, 2027, 2035]) {
    const efem = new Efemerida(cti(`data/polohy-${rok}.json`));
    let n = 0;
    for (const p of cti(`tests/data/kontrola-${rok}.json`).places) {
      const m = pozorovatel(p.lat, p.lon, p.elevation_m);
      for (const [klic, vzor] of Object.entries(p.objects)) {
        const b = bod(seznam.find((o) => o.klic === klic), rok);
        vzor.forEach(([alt, az], i) => {
          const d = odstup(efem.poloha(m, b, p.times[i]), { alt, az }) * 3600;
          assert.ok(d < 60, `${klic} ${p.name} ${d}`);
          n++;
        });
      }
    }
    assert.equal(n, 9 * 12 * 40);
  }
});

test('seznam objektů a hledání', () => {
  const seznam = objekty(cti('data/objekty.json'));
  assert.equal(new Set([...seznam.map((o) => o.klic), ...TELESA]).size, seznam.length + TELESA.length);
  for (const o of seznam) {
    assert.ok(o.druhText && o.pos[2026] && o.pos[2027], o.klic);
    if (o.druh === 'constellation') assert.ok(o.plocha > 0 && o.oznaceni.length === 2, o.klic);
    // souhvězdí jižní oblohy (Mečoun, Tukan …) v seznamu nejsou, objekt je má jen jako text
    else assert.ok(Number.isFinite(o.mag) && (o.jizni || seznam.some((c) => c.druh === 'constellation' && c.nazev === o.souhvezdi)), o.klic);
    assert.ok(BARVY[o.druh] && !symbol(o.druh).includes('undefined'), o.druh);
  }
  const klice = (t) => najdi(seznam, t).map((o) => o.klic);
  assert.ok(klice('plejady').includes('pleiades'));
  assert.ok(klice('M45').includes('pleiades'));
  assert.deepEqual(klice('m 31'), klice('M31'));
  assert.equal(najdi(seznam, 'm 3').filter((o) => o.presne).length, 1);
  // katalogové číslo celé: na M1 ne M103, M13, M12; M3 nenabídne M31
  assert.deepEqual(klice('M1'), ['m1']);
  // celý Messierův katalog, anglické názvy, dvojhvězdy ve skupině hvězd, objekty jen pro dalekohled
  const messier = new Set(seznam.flatMap((o) => [o.nazev, ...o.oznaceni]).filter((n) => /^M\d+$/.test(n)));
  assert.equal(messier.size, 110);
  assert.ok(klice('Pleiades').includes('pleiades'));
  const dvoj = najdi(seznam, 'dvojhvězda');
  assert.ok(dvoj.length >= 15 && dvoj.every((o) => o.skupina === 'hvezdy' && o.rozestup > 0), dvoj.map((o) => o.klic).join());
  assert.ok(klice('dvojhvezda').includes('mizar'));
  assert.ok(seznam.filter((o) => o.dalekohled).length >= 15);
  assert.ok(seznam.find((o) => o.klic === 'm57')?.dalekohled);
  assert.equal(dvojhvezdaText(708, [2.2, 4]), 'Složky 2,2 a 4 mag jsou 11,8′ od sebe, triedr je snadno oddělí.');
  assert.match(dvojhvezdaText(14, null), /^Složky jsou 14″ od sebe, triedrem je neoddělíte/);
  assert.deepEqual(klice('m3'), ['m3']);
  assert.deepEqual(klice('ngc 7089'), ['m2']);
  assert.deepEqual(najdi(seznam, 'ngc 224').filter((o) => o.presne).map((o) => o.klic), klice('m31'));
  assert.ok(klice('orion').length > 4);
  assert.deepEqual(klice('xyzxyz'), []);
  assert.deepEqual(klice(' '), []);
  assert.equal(velikostText([16]), '16′');
  assert.equal(velikostText([178, 63]), '3 × 1,1°');
  assert.equal(velikostText(null), '');
  assert.ok(Math.abs(odstup({ alt: 0, az: 350 }, { alt: 0, az: 10 }) - 20) < 1e-9);
});

test('seznam všech objektů se vypíše rychle', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json')), m = pozorovatel(CB.lat, CB.lon, CB.elevation_m);
  const t0 = performance.now();
  for (const o of objekty(cti('data/objekty.json'))) naObzoru(efem, pravidla, m, bod(o, 2026), iso('2026-12-20T21:30Z'));
  const ms = performance.now() - t0;
  console.log(`# ${ms.toFixed(0)} ms`);
  assert.ok(ms < 1500);
});

test('půlkruh výšky jde dát před kolo', () => {
  const polohy = { moon: { alt: 30, az: 200 }, sun: { alt: -20, az: 300 } };
  const kresba = (vpredu) => cifernik({ vpredu, polohy, vybrane: 'moon', mesic: { osvetleni: 0.5, natoceni: 90, popis: '' }, udaje: [['', ''], ['', '']], sirka: 390 });
  const posledni = (s) => s.slice(s.lastIndexOf('data-cast="')).match(/"(\w+)"/)[1];
  assert.equal(posledni(kresba('azimut')), 'azimut');
  assert.equal(posledni(kresba('vyska')), 'vyska');
  assert.ok(!/NaN|undefined/.test(kresba('azimut') + kresba('vyska')));
});

test('vzdálenost Slunce v přísluní a odsluní', () => {
  const efem = new Efemerida(cti('data/polohy-2026.json'));
  const text = cti('data/jevy-2026.json').apsides.map((a) => {
    const km = Math.hypot(...efem.geocentricky('sun', iso(a.time)));
    assert.ok(Math.abs(km - a.distance_km) < 2000, `${a.event} ${km}`);
    return vzdalenostSlunce(km);
  });
  assert.deepEqual(text, ['147,1 mil. km', '152,1 mil. km']);
});

test('stáří Měsíce, nejbližší nov, čtvrti a úplněk', () => {
  const faze = ROKY.flatMap((r) => cti(`data/jevy-${r}.json`).moon_phases).map((f) => ({ ...f, cas: iso(f.time) }));
  const udaje = (od, cas = od) => udajeMesice(faze, iso(od), iso(cas), 'Europe/Prague');
  // nov 9. 12. v 0:52 UTC zůstává celou noc, i když už nastal, a stáří začne od nuly
  assert.deepEqual(udaje('2026-12-08T11:00:00Z'), [['stáří', '29,2 dne'], ['nov', '9. 12. 1:52'], ['první čtvrť', '17. 12. 6:43'], ['superúplněk', '24. 12. 2:28'], ['poslední čtvrť', '30. 12. 20:00']]);
  assert.deepEqual(udaje('2026-12-08T11:00:00Z', '2026-12-09T03:16:00Z')[0], ['stáří', '0,1 dne']);
  assert.deepEqual(udaje('2026-12-08T11:00:00Z', '2026-12-09T03:16:00Z')[1], ['nov', '9. 12. 1:52']);
  // přes Nový rok, dřívější jev je první
  assert.deepEqual(udaje('2026-12-31T11:00:00Z').map(([a]) => a), ['stáří', 'nov', 'první čtvrť', 'superúplněk', 'poslední čtvrť']);
  assert.equal(udaje('2025-12-31T11:00:00Z')[1].join(' '), 'úplněk 3. 1. 11:03');
  // kraje dat
  assert.equal(udaje('2025-01-05T11:00:00Z')[0][1], '–');
  assert.deepEqual(udaje('2035-12-31T11:00:00Z').slice(1), [['nov', '–'], ['první čtvrť', '–'], ['úplněk', '–'], ['poslední čtvrť', '–']]);
  // stáří nikdy nepřesáhne nejdelší synodický měsíc
  for (let t = iso('2025-02-01T00:00:00Z'); t < iso('2035-12-31T00:00:00Z'); t += 86400) {
    const [[, s]] = udajeMesice(faze, t, t, 'UTC');
    assert.ok(parseFloat(s.replace(',', '.')) <= 29.9, s);
  }
});

test('datum ze systémového výběru', () => {
  assert.equal(doIso({ rok: 2027, mesic: 3, den: 5 }), '2027-03-05');
  assert.deepEqual(zIso('2027-03-05'), { rok: 2027, mesic: 3, den: 5 });
  for (const s of ['', '2027-02-30', '5. 3. 2027']) assert.equal(zIso(s), null);
});

test('souřadnice zkopírované z mapy', () => {
  const blizko = (t, lat = 48.8545, lon = 14.211) => {
    const s = souradniceZTextu(t);
    assert.ok(s && Math.abs(s.lat - lat) < 1e-3 && Math.abs(s.lon - lon) < 1e-3, `${t} → ${JSON.stringify(s)}`);
  };
  for (const t of [
    '48.8545, 14.2110', '48.8545,14.2110', '48,8545, 14,2110', ' 48.85450° N, 14.21100° E ', '48,85450° s. š., 14,21100° v. d.',
    '48.8545000N, 14.2110000E', '48°51\'16.2"N 14°12\'39.6"E', '48°51′16,2″ s. š. 14°12′39,6″ v. d.',
    'https://maps.apple.com/?ll=48.8545,14.2110&q=Ozna%C4%8Den%C3%A9%20m%C3%ADsto',
    'https://maps.apple.com/place?coordinate=48.8545,14.2110&name=X',
    'https://www.google.com/maps/place/X/@48.9,14.3,12z/data=!3m1!4b1!4m5!3d48.8545!4d14.2110',
    'https://www.google.com/maps/@48.8545,14.2110,12z', 'https://maps.google.com/?q=48.8545%2C14.2110', 'geo:48.8545,14.2110?z=11',
    'https://mapy.com/cs/turisticka?source=coor&id=14.2110%2C48.8545&x=14.3&y=48.9&z=12', 'https://mapy.cz/zakladni?x=14.2110&y=48.8545&z=12',
  ]) blizko(t);
  blizko('38.72° N, 9.14° W', 38.72, -9.14);
  // desetinné čárky a české světové strany
  for (const x of ['48,8545,14,2110', '48,8545 14,2110', '48,8545; 14,2110', '48,8545\n14,2110', '48,8545°\u00a0S, 14,2110°\u00a0V', '48,8545° N, 14,2110° E',
    '48°51′16,2″ S, 14°12′39,6″ V', 'šířka: 48,8545, délka: 14,2110', 'https://maps.apple.com/?ll=48,8545,14,2110&z=11',
    'https://maps.apple.com/place?coordinate=48%2C8545%2C14%2C2110', 'https://www.google.com/maps/@48,8545,14,2110,12z', 'geo:48,8545,14,2110']) blizko(x);
  blizko('33,86° J, 151,21° V', -33.86, 151.21);
  blizko('38,72° S, 9,14° Z', 38.72, -9.14);
  blizko('33.86° S, 151.21° E', -33.86, 151.21);
  blizko('https://maps.apple.com/?ll=48.85,14.21', 48.85, 14.21);
  blizko('-33.86, 151.21', -33.86, 151.21);
  blizko('33,86° j. š. 9,14° z. d.', -33.86, -9.14);
  for (const t of ['', 'Chvalšiny', '382 08 Chvalšiny 38', '48.8545', '95.5, 14.2', 'https://maps.app.goo.gl/AbC123', 'https://maps.apple/p/x1.5']) {
    assert.equal(souradniceZTextu(t), null, t);
  }
});

test('komety: elipsa, parabola i hyperbola do 60″ od Skyfieldu', () => {
  const k = cti('tests/data/kontrola-komety.json');
  const efem = [2026, 2027].map((rok) => new Efemerida(cti(`data/polohy-${rok}.json`)));
  assert.ok(k.comets.length >= 8);
  for (const c of k.comets) {
    const d = drahaKomety(c.line);
    assert.equal(d.nazev, c.name);
    k.times.forEach((t, i) => {
      const e = efem[new Date(t * 1000).getUTCFullYear() - 2026], x = kometa(e, d, t), kde = `${c.name} ${t}`;
      const ra = Math.atan2(x.km[1], x.km[0]) / RAD, dec = Math.asin(x.km[2] / x.odZeme / AU) / RAD;
      assert.ok(odstup({ alt: dec, az: ra }, { alt: c.dec[i], az: c.ra[i] }) * 3600 < 60, kde);
      assert.ok(Math.abs(x.odZeme - c.delta_au[i]) < 2e-4 && Math.abs(x.odSlunce - c.r_au[i]) < 2e-4, kde);
      assert.ok(Math.abs(x.mag - c.mag[i]) < 0.02, kde);
      // výška a azimut přes interpolaci noci
      const noc = kometaNoci(e, d, { od: t - 40000, do: t + 46400 });
      k.places.forEach((p, j) => {
        const q = e.poloha(pozorovatel(p.lat, p.lon, p.elevation_m), noc, t);
        const [alt, az] = (Array.isArray(c.altaz) ? c.altaz[j] : c.altaz[p.name])[i];
        assert.ok(odstup(q, { alt, az }) * 3600 < 60, `${kde} ${p.name}`);
      });
    });
  }
});

test('soubor komet: chybějící údaje a cizí obsah', () => {
  const radek = cti('tests/data/kontrola-komety.json').comets[0].line;
  const bezJasnosti = drahaKomety(radek.slice(0, 91) + ' '.repeat(9) + radek.slice(100));
  assert.equal(bezJasnosti.H, null);
  assert.equal(kometa(new Efemerida(cti('data/polohy-2026.json')), bezJasnosti, iso('2026-12-20T21:30Z')).mag, null);
  assert.equal(drahaKomety(''), null);
  assert.equal(drahaKomety('<!doctype html><title>Not found</title>'), null);
  assert.throws(() => kometyZeSouboru('<html>chyba</html>'));
  const podvrh = drahaKomety(`${radek.slice(0, 102)}${'C/1 <img src=x onerror="a">'.padEnd(56)}${radek.slice(158)}`);
  assert.ok(!/[<>"&]/.test(podvrh.nazev));
  assert.equal(kometyZeSouboru(Array(60).fill(radek).join('\n')).length, 60);
  assert.ok(hledatKometu({ nazev: 'C/2025 A1 (ATLAS)' }).includes('atlas'));
});

test('souhvězdí', () => {
  const seznam = objekty(cti('data/objekty.json')), orion = seznam.find((o) => o.klic === 'ori');
  assert.equal(seznam.filter((o) => o.skupina === 'souhvezdi').length, 65);
  const v = vSouhvezdi(seznam, orion);
  assert.ok(v.length >= 9 && v[0].nazev === 'Rigel' && v.some((o) => o.klic === 'm42') && v[v.length - 1].druh !== 'star');
  // přesná shoda je jen samo souhvězdí, ne všechno, co v něm leží
  assert.deepEqual(najdi(seznam, 'orion').filter((o) => o.presne).map((o) => o.klic), ['ori']);
  assert.ok(najdi(seznam, 'orion').length > 9);
  assert.deepEqual(najdi(seznam, 'velky vuz').map((o) => o.klic), ['uma']);
  assert.ok(najdi(seznam, 'ursa').length === 2);
  // Orion vrcholí na jihu, 90° − šířka + deklinace
  const efem = new Efemerida(cti('data/polohy-2026.json')), noc = vecer(efem, pravidla, CB, { rok: 2026, mesic: 12, den: 20 });
  const b = bod(orion, 2026), p = prubeh(efem, pravidla, noc, b);
  assert.ok(Math.abs(p.kulminace.alt - (90 - CB.lat + b.dec)) < 0.01);
});

test('hodiny jdou stejně jako telefon', () => {
  const t = iso('2026-12-20T21:30:50Z');
  assert.equal(naHodinach(t, CB.tz), '22:30');
  assert.equal(hodiny(t, CB.tz), '22:31');   // časy jevů se zaokrouhlují jako v kalendáři
  // zobrazený čas plus zbývající doba dá zobrazený konec
  assert.deepEqual(zbyva({ tma: true, zmena: iso('2026-12-21T06:15:51Z') }, t, CB.tz), ['do rána zbývá', '8 h 46 min', '7:16']);
});

test('roky na sebe navazují a objekty mají polohu pro každý', () => {
  const m = pozorovatel(CB.lat, CB.lon, CB.elevation_m), efem = ROKY.map((r) => new Efemerida(cti(`data/polohy-${r}.json`)));
  const seznam = objekty(cti('data/objekty.json'));
  assert.deepEqual(ROKY, cti('data/objekty.json').years);
  ROKY.forEach((rok, i) => {
    if (i) assert.equal(rok, ROKY[i - 1] + 1);
    assert.equal(cti(`data/polohy-${rok}.json`).year, rok);
    for (const o of seznam) { const b = bod(o, rok); assert.ok(b.ra >= 0 && b.ra < 24 && Math.abs(b.dec) <= 90, `${o.klic} ${rok}`); }
    if (i) for (const k of TELESA) {
      const t = iso(`${rok}-01-01T00:30Z`);
      assert.ok(odstup(efem[i - 1].poloha(m, k, t), efem[i].poloha(m, k, t)) * 3600 < 1, `${k} ${rok}`);
    }
  });
});

test('náhodná místa a noci: žádný nesmysl v textu ani v kresbě', () => {
  const seznam = objekty(cti('data/objekty.json'));
  const efem = { 2026: new Efemerida(cti('data/polohy-2026.json')), 2027: new Efemerida(cti('data/polohy-2027.json')) };
  let s = 7;
  const nahoda = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) {
    const misto = { lat: [90, -90, 66.56][i] ?? 28 + nahoda() * 54, lon: -30 + nahoda() * 70, elevation_m: 200, tz: ['Europe/Prague', 'Atlantic/Azores', 'Europe/Istanbul'][i % 3] };
    const rok = 2026 + i % 2, e = efem[rok], o = seznam[Math.floor(nahoda() * seznam.length)];
    const v = vecer(e, pravidla, misto, i % 6 ? posunDen({ rok, mesic: 1, den: 1 }, Math.floor(nahoda() * 365)) : { rok, mesic: 12, den: 31 });
    const t = v.od + nahoda() * (v.do - v.od), q = prubeh(e, pravidla, v, bod(o, rok)), polohy = { [o.klic]: e.poloha(v.misto, bod(o, rok), t) };
    for (const k of TELESA) polohy[k] = e.poloha(v.misto, k, t);
    const vse = [...shrnuti(v, pravidla.names, misto.tz), ...zbyva(pozorovani(v, t), t, misto.tz), obzorText(naObzoru(e, pravidla, v.misto, bod(o, rok), t), misto.tz),
      pas(v, misto.tz, 358, { viditelna: q.viditelna, druh: o.druh }),
      cifernik({ polohy, vybrane: o.klic, druhy: { [o.klic]: o.druh }, mesic: { osvetleni: 0.5, natoceni: 10, popis: '' }, udaje: [['', ''], ['', '']], sirka: 390 })].join('|');
    assert.ok(!/NaN|undefined|null|Infinity/.test(vse), `${misto.lat} ${misto.lon} ${JSON.stringify(v.datum)}`);
  }
});

test('hvězdy z katalogu: výšky a azimuty proti Skyfieldu do 1′', () => {
  const soubory = { 'hvezdy-6': cti('data/hvezdy-6.json'), 'hvezdy-7': cti('data/hvezdy-7.json') };
  const kat = Object.fromEntries(Object.entries(soubory).map(([k, d]) => [k, katalog(d)]));
  const matice = soubory['hvezdy-6'].to_date, kontrola = cti('tests/data/kontrola-hvezdy.json');
  assert.deepEqual(Object.keys(matice).map(Number), ROKY);
  let n = 0;
  for (const p of kontrola.places) {
    const m = pozorovatel(p.lat, p.lon, p.elevation_m);
    p.times.forEach((t, j) => {
      const rok = new Date(t * 1000).getUTCFullYear(), efem = new Efemerida(cti(`data/polohy-${rok}.json`));
      const obz = obzorovy(m, efem.hvezdnyCas(t));
      for (const s of p.stars) {
        const v = naDatum(kat[s.file], matice[rok]).subarray(3 * s.index, 3 * s.index + 3);
        const d = odstup(vyskaAzimut(obz(...v)), { alt: s.altaz[j][0], az: s.altaz[j][1] });
        assert.ok(d < 1 / 60, `${p.name} ${rok} ${s.wikidata}: ${(d * 60).toFixed(2)}′`);
        n++;
      }
    });
  }
  assert.ok(n >= 150, `${n}`);
});

test('pojmenované hvězdy z objekty.json leží v katalogu a čáry souhvězdí mají 88 souhvězdí', () => {
  const kat = katalog(cti('data/hvezdy-6.json')), rok = 2027, v = naDatum(kat, kat.matice[rok]);
  for (const o of objekty(cti('data/objekty.json')).filter((x) => x.druh === 'star')) {
    const [ra, dec] = o.pos[rok], a = ra * RAD, d = dec * RAD, x = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
    let nej = 0;
    for (let i = 0; i < kat.n; i++) nej = Math.max(nej, x[0] * v[3 * i] + x[1] * v[3 * i + 1] + x[2] * v[3 * i + 2]);
    assert.ok(Math.acos(Math.min(1, nej)) / RAD < 1 / 60, o.nazev);
  }
  assert.equal(Object.keys(caryZeSouboru(cti('data/souhvezdi-cary.json'))).length, 88);
});

test('hranice souhvězdí: body z kontroly leží ve správném souhvězdí, každé souhvězdí má uzavřenou hranici', () => {
  const hranice = hraniceZeSouboru(cti('data/souhvezdi-hranice.json')), kontrola = cti('tests/data/kontrola-skyview.json');
  const zkratky = new Set(hranice.flatMap((h) => h.c));
  assert.equal(zkratky.size, 88);
  assert.ok(kontrola.borders.length >= 20);
  for (const b of kontrola.borders) {
    for (const z of b.border) assert.equal(bodVSouhvezdi(hranice, z, b.ra, b.dec), z === b.constellation, `${b.ra} ${b.dec} ${z}`);
  }
  // každá hvězda do 6 mag leží právě v jednom souhvězdí
  const h6 = cti('data/hvezdy-6.json');
  for (const [ra, dec] of h6.stars) assert.equal(souhvezdiBodu(hranice, ra / h6.unit, dec / h6.unit).length, 1, `${ra} ${dec}`);
  // Polárka v Malé medvědici, Betelgeuze v Orionu, Sirius ve Velkém psu, ne jinde
  for (const [ra, dec, z] of [[37.95, 89.26, 'UMi'], [88.79, 7.41, 'Ori'], [101.29, -16.72, 'CMa']]) {
    assert.deepEqual([...zkratky].filter((x) => bodVSouhvezdi(hranice, x, ra, dec)), [z]);
  }
});

test('Mléčná dráha: stupně jasu v kontrolních bodech', () => {
  const mw = mlecnaZeSouboru(cti('data/mlecna-draha.json')), kontrola = cti('tests/data/kontrola-skyview.json');
  assert.equal(mw.length, 3);
  assert.ok(kontrola.milky_way.length >= 5);
  for (const b of kontrola.milky_way) assert.equal(stupenMlecneDrahy(mw, b.ra, b.dec), b.level, b.name);
});

test('namíření telefonem: směr zad telefonu z natočení', () => {
  const sm = (a, b, g) => { const v = smerTelefonu(a, b, g); return [Math.round(v.alt * 10) / 10 + 0, Math.round(v.az * 10) / 10 % 360 + 0]; };
  assert.equal(sm(0, 0, 0)[0], -90);                // displejem nahoru na stole: záda míří dolů
  assert.deepEqual(sm(0, 90, 0), [0, 0]);           // svisle, horní hrana nahoru, alfa 0: záda k severu
  assert.deepEqual(sm(90, 90, 0), [0, 270]);        // otočený proti směru hodinových ručiček o 90°: k západu
  assert.deepEqual(sm(270, 90, 0), [0, 90]);
  assert.deepEqual(sm(0, 120, 0), [30, 0]);         // zakloněný o 30°: záda 30° nad obzor
  assert.deepEqual(sm(0, 0, -90), [0, 90]);         // na šířku, displej k západu: záda k východu
  assert.equal(sm(0, 180, 0)[0], 90);               // displejem dolů nad hlavou: záda do zenitu
  // kurz ze Safari: záda na východ (90°) = alfa 270°; deklinace 5° na východ posune azimut o 5°
  assert.deepEqual(sm(alfaKSeveru({ kurz: 90 }), 90, 0), [0, 90]);
  assert.deepEqual(sm(alfaKSeveru({ kurz: 90 }, 5), 90, 0), [0, 95]);
  assert.deepEqual(sm(alfaKSeveru({ alfa: 270 }, 5), 90, 0), [0, 95]);
});

test('namíření telefonem: chvění ruky se utlumí, otočení se dožene', () => {
  const uhel = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / RAD;
  const start = zVyskyAzimutu(30, 180);
  // chvění ±1° kolem stejného směru: mapa se pohne nejvýš o desetiny stupně
  let v = start;
  for (let i = 0; i < 120; i++) v = vyhladSmer(v, zVyskyAzimutu(30 + Math.sin(i * 1.7), 180 + Math.cos(i * 2.3)));
  assert.ok(uhel(v, start) < 0.3, `${uhel(v, start)}`);
  // otočení o 40°: po půl sekundě (30 událostí) zbývá méně než 1°
  v = start;
  const cil = zVyskyAzimutu(30, 220);
  for (let i = 0; i < 30; i++) v = vyhladSmer(v, cil);
  assert.ok(uhel(v, cil) < 1, `${uhel(v, cil)}`);
  assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-12);
});

test('magnetická deklinace z mřížky: do 0,5° proti WMM', () => {
  const d = cti('data/deklinace.json'), kontrola = cti('tests/data/kontrola-skyview.json');
  assert.deepEqual(Object.keys(d.values).map(Number), ROKY);
  for (const m of kontrola.declination) {
    for (const [rok, ocekavano] of Object.entries(m.declination)) {
      const x = magnetickaDeklinace(d, rok, m.lat, m.lon);
      assert.ok(Math.abs(x - ocekavano) < 0.5, `${m.name} ${rok}: ${x} × ${ocekavano}`);
    }
  }
  assert.equal(magnetickaDeklinace(d, 2027, 10, 14), null);
});

test('Skyview: celá obloha má sever nahoře, východ vlevo a obzor na okraji', () => {
  const p = promitani({ alt: 90, az: 180, pole: 180, sirka: 400 });
  const bod = (alt, az) => p(zVyskyAzimutu(alt, az)).map((x) => Math.round(x * 10) / 10 + 0);
  assert.deepEqual(bod(90, 0), [0, 0]);
  assert.deepEqual(bod(0, 0), [0, -200]);
  assert.deepEqual(bod(0, 90), [-200, 0]);
  assert.deepEqual(bod(0, 180), [0, 200]);
  assert.deepEqual(bod(0, 270), [200, 0]);
  assert.ok(Math.abs(Math.hypot(...bod(45, 123)) - 200 * Math.tan(22.5 * RAD)) < 0.2);
  // výřez k jihu: zenit nahoře, západ vpravo
  const j = promitani({ alt: 20, az: 180, pole: 60, sirka: 400 });
  assert.deepEqual(j(zVyskyAzimutu(20, 180)).map((x) => Math.round(x) + 0), [0, 0]);
  assert.ok(j(zVyskyAzimutu(40, 180))[1] < 0 && j(zVyskyAzimutu(20, 200))[0] > 0);
  assert.equal(j(zVyskyAzimutu(-20, 0)), null);
  assert.deepEqual([180, 90, 60, 20, 10].map(mezPole), [4.5, 5, 5.5, 6.5, 7.5]);
  assert.ok(polomerHvezdy(-3, 4.5) === 4.5 && polomerHvezdy(4.5, 4.5) === 0.6);
  // obraz kružnice výšky: v celé obloze soustředné kružnice, ve výřezu obzor pod středem
  const k = kruzniceVysky(p, 30);
  assert.ok(Math.hypot(k.x, k.y) < 0.01 && Math.abs(k.r - 200 * Math.tan(30 * RAD)) < 0.01);
  const o = kruzniceVysky(j, 0);
  for (const az of [170, 180, 190]) {
    const b = j(zVyskyAzimutu(0, az));
    assert.ok(Math.abs(Math.hypot(b[0] - o.x, b[1] - o.y) - o.r) < 0.01);
  }
  assert.ok(j(zVyskyAzimutu(0, 180))[1] > 0);
  assert.ok(kruzniceVysky(promitani({ alt: 0, az: 180, pole: 60, sirka: 400 }), 0).primka);
});

test('barva hvězd podle B−V: Rigel modrobílý, Vega bílá, Arcturus oranžový, Betelgeuze a Antares nejčervenější', () => {
  const h = katalog(JSON.parse(fs.readFileSync(new URL('../data/hvezdy-6.json', import.meta.url), 'utf8')));
  const skupinaI = (i) => h.skupiny.findIndex((s) => s.includes(i));
  const skupina = (bayer) => skupinaI([...h.bayer].find(([, b]) => b === bayer)[0]);
  // Antares nemá v katalogu označení, hledá se podle polohy (α 247,35°, δ −26,43°)
  const antares = h.mag.findIndex((m, i) => {
    const [x, y, z] = h.xyz.subarray(3 * i, 3 * i + 3), ra = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360, dec = Math.asin(z) * 180 / Math.PI;
    return m < 1.5 && Math.abs(ra - 247.35) < 0.2 && Math.abs(dec + 26.43) < 0.2;
  });
  const posledni = BARVY_HVEZD.length - 1;
  assert.equal(skupina('α Ori'), posledni);
  assert.equal(skupinaI(antares), posledni);
  assert.ok(skupina('β Ori') <= 1);
  assert.equal(skupina('α Lyr'), 2);
  assert.ok(skupina('α Boo') >= 5 && skupina('α Boo') < posledni);
  assert.equal(skupinaBarvy(null), 2);
  assert.equal(h.skupiny.reduce((a, s) => a + s.length, 0), h.n);
  for (const s of h.skupiny) for (let j = 1; j < s.length; j++) assert.ok(h.mag[s[j]] >= h.mag[s[j - 1]], 've skupině od nejjasnější');
});

test('symbol Měsíce podle fáze', () => {
  const tvar = (o, d) => { nastavFaziMesice(o, d); return [tahSymbolu('moon'), symbol('moon')]; };
  const [nov, novSvg] = tvar(0.02, true), [dorusta] = tvar(0.3, true), [uplnek, uplnekSvg] = tvar(0.97, false), [couva] = tvar(0.3, false);
  assert.equal(new Set([nov, dorusta, couva]).size, 3);
  assert.equal(nov, uplnek);
  assert.ok(novSvg.includes('fill:none') && !uplnekSvg.includes('fill:none'));
  assert.equal(nastavFaziMesice(0.3, false), false);
  assert.equal(nastavFaziMesice(0.3, true), true);
});

test('meteorické roje: aktivní v noci, každý jednou, věta ve shrnutí', async () => {
  const { rojeZeSouboru, aktivniRoje, rojeKDatu, rojJakoObjekt } = await import('../js/jadro/roje.js');
  const roje = rojeZeSouboru(ROKY.map((r) => cti(`data/jevy-${r}.json`)));
  // Kvadrantidy přes Nový rok jsou ve dvou souborech, počítají se jednou
  assert.equal(roje.filter((r) => r.kod === 'QUA' && new Date(r.max * 1000).getUTCFullYear() === 2026).length, 1);
  const noc = (d) => [iso(`${d}T12:00:00Z`), iso(`${d}T12:00:00Z`) + 86400];
  assert.deepEqual(aktivniRoje(roje, ...noc('2026-12-13')).map((r) => r.kod), ['GEM']);
  assert.deepEqual(aktivniRoje(roje, ...noc('2026-08-01')).map((r) => r.kod).sort(), ['PER', 'SDA']);
  assert.deepEqual(aktivniRoje(roje, ...noc('2026-03-01')), []);
  const k = rojeKDatu(roje, ...noc('2026-12-13'));
  assert.equal(k.length, new Set(roje.map((r) => r.kod)).size);
  assert.ok(k[0].aktivni && k[0].kod === 'GEM' && k.slice(1).every((r) => !r.aktivni && r.od > iso('2026-12-13T12:00:00Z')));
  assert.equal(k.find((r) => r.kod === 'LYR').max > iso('2027-04-01T00:00:00Z'), true);
  const o = rojJakoObjekt(k[0], ROKY);
  assert.deepEqual(bod(o, 2030), { ra: 112 / 15, dec: 33 });
  const v = vecer(new Efemerida(cti('data/polohy-2026.json')), cti('data/pravidla.json'), { lat: 50.08, lon: 14.42, elevation_m: 200, tz: 'Europe/Prague' }, { rok: 2026, mesic: 12, den: 13 });
  const vety = shrnuti(v, cti('data/pravidla.json').names, 'Europe/Prague', [{ ...k[0], viditelna: [[v.tma[0][0], v.tma[0][1]]] }]);
  assert.match(vety.at(-1).replace(/[\u00a0\u2060]/g, (z) => (z === '\u00a0' ? ' ' : '')), /^Meteorický roj Geminidy: maximum 14\. 12\. v 14:49, za ideálních podmínek až 150 meteorů za hodinu\. Radiant je nad 10° celou noc\.$/);
});

test('střelky v Kompasu: jih podle kurzu naplocho, vodorovná nastojato', async () => {
  const { uhlyStrelky } = await import('../js/jadro/hvezdy.js');
  const blizko = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180) < 0.01;
  // naplocho, horní okraj k jihu: střelka nahoře; k východu (alfa 270): jih vpravo, 90° po směru hodin
  assert.ok(blizko(uhlyStrelky(180, 0, 0).jih, 0));
  assert.ok(blizko(uhlyStrelky(270, 0, 0).jih, 90));
  assert.ok(blizko(uhlyStrelky(0, 5, -5).jih, 180));
  // nastojato: rovně 0°, pootočený telefon posune vodorovnou o stejný úhel
  assert.ok(Math.abs(uhlyStrelky(0, 90, 0).vodorovna) < 0.01);
  assert.ok(Math.abs(Math.abs(uhlyStrelky(0, 80, 30).vodorovna) - Math.atan2(Math.cos(80 * Math.PI / 180) * Math.sin(30 * Math.PI / 180), Math.sin(80 * Math.PI / 180)) * 180 / Math.PI) < 0.01);
  assert.deepEqual(uhlyStrelky(0, 45, 0), {});
  const n = uhlyStrelky(0, 80, 30);
  assert.equal(n.zrcadlo, -n.vodorovna);
});
