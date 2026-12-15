// Hvězdy, deep-sky objekty a souhvězdí z astrocalu (data/objekty.json). Bez DOM.

import { FORMAT, RAD } from './efemerida.js';
import { normalizuj } from './mista.js';

export function objekty(d) {
  if (d.format !== FORMAT) throw new Error(`Neznámý formát objektů: ${d.format}`);
  const seznam = d.objects.map((o) => {
    const oznaceni = o.designations ?? [], hvezda = o.kind === 'star' || o.kind === 'double_star';
    return {
      klic: o.key, nazev: o.name, druh: o.kind, druhText: d.kinds[o.kind], skupina: hvezda ? 'hvezdy' : 'triedr',
      oznaceni, souhvezdi: o.constellation, mag: o.mag, velikost: o.size ?? null, tezsi: Boolean(o.hard), jizni: Boolean(o.south), pozn: o.note ?? '', pos: o.pos,
      // dvojhvězdy (i Mizar a Albireo, které jsou hvězdy): rozestup složek v ″ a jejich jasnosti
      rozestup: o.sep ?? null, slozky: o.mags ?? null, dalekohled: Boolean(o.scope),
      hledat: [o.name, ...oznaceni, ...(o.aliases ?? []), ...(o.sep ? ['dvojhvězda'] : [])].map(normalizuj), hledatSouhvezdi: normalizuj(o.constellation),
    };
  });
  const souhvezdi = (d.constellations ?? []).map((c) => ({
    klic: c.key, nazev: c.name, druh: 'constellation', druhText: 'souhvězdí', skupina: 'souhvezdi', oznaceni: [c.latin, c.abbr],
    mag: null, velikost: null, plocha: c.area, tezsi: false, pozn: c.note ?? '', pos: c.pos,
    hledat: [c.name, c.latin, c.abbr, ...(c.aliases ?? [])].map(normalizuj),
  }));
  return [...seznam, ...souhvezdi];
}

/** Hvězdy a pak deep-sky objekty v souhvězdí, od nejjasnějších. */
export const vSouhvezdi = (seznam, souhvezdi) => seznam.filter((o) => o.souhvezdi === souhvezdi.nazev)
  .sort((a, b) => (b.druh === 'star') - (a.druh === 'star') || a.mag - b.mag);

/** Poloha objektu v daném roce pro výpočet: rektascenze v hodinách, deklinace ve stupních. */
export const bod = (o, rok) => ({ ra: o.pos[rok][0] / 15, dec: o.pos[rok][1] });

const bezMezer = (s) => s.replace(/ /g, '');

/** Objekty podle názvu, označení nebo souhvězdí; nezáleží na mezeře (M 31 i M31), katalogové číslo musí sedět celé. Přesná shoda má presne: true. */
export function najdi(seznam, text) {
  const dotaz = normalizuj(text), spojeny = bezMezer(dotaz);
  if (!dotaz) return [];
  // katalogové číslo (M 1, NGC 224) musí sedět celé: na „M1“ nenabízet M103, M13 a M12
  const k = /^(m|ngc|ic|mel|cr|hip|hr|hd)\s?(\d+)$/.exec(dotaz), katalog = k && new RegExp(`(^|\\s)${k[1]} ?${k[2]}(?!\\d)`);
  const sedi = katalog ? (n) => katalog.test(n) : (n) => n.includes(` ${dotaz}`) || bezMezer(n).startsWith(spojeny);
  return seznam.filter((o) => o.hledat.some(sedi) || (o.hledatSouhvezdi && sedi(o.hledatSouhvezdi)))
    .map((o) => ({ ...o, presne: o.hledat.some((n) => bezMezer(n) === spojeny) }));
}

const cz = (x, d = 1) => x.toFixed(d).replace('.', ',').replace(/,0$/, '');

/** Rozestup dvojhvězdy: do 2′ ve vteřinách, jinak v minutách. */
export const rozestupText = (s) => (s < 120 ? `${Math.round(s)}″` : `${cz(s / 60)}′`);

/** Věta o dvojhvězdě: jasnosti složek, rozestup a jestli je triedr oddělí. */
export function dvojhvezdaText(rozestup, slozky) {
  const jak = rozestup >= 60 ? 'triedr je snadno oddělí' : rozestup >= 25 ? 'triedr je oddělí, nejlépe opřený nebo ze stativu' : 'triedrem je neoddělíte, chce to dalekohled';
  const mags = slozky?.length === 2 ? `Složky ${cz(slozky[0])} a ${cz(slozky[1])} mag jsou` : 'Složky jsou';
  return `${mags} ${rozestupText(rozestup)} od sebe, ${jak}.`;
}

/** Úhlová velikost: minuty, od dvou stupňů stupně. */
export function velikostText(v) {
  if (!v) return '';
  const stupne = Math.max(...v) >= 120;
  return v.map((x) => (stupne ? x / 60 : x).toFixed(stupne ? 1 : 0).replace('.', ',').replace(/,0$/, '')).join(' × ') + (stupne ? '°' : '′');
}

/** Úhlová vzdálenost dvou míst na obloze ve stupních. */
export function odstup(a, b) {
  const s = Math.sin((a.alt - b.alt) * RAD / 2) ** 2
    + Math.cos(a.alt * RAD) * Math.cos(b.alt * RAD) * Math.sin((a.az - b.az) * RAD / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(s))) / RAD;
}
