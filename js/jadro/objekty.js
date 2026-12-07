// Hvězdy a objekty pro triedr z astrocalu (data/objekty.json). Bez DOM.

import { FORMAT, RAD } from './efemerida.js';
import { normalizuj } from './mista.js';

export function objekty(d) {
  if (d.format !== FORMAT) throw new Error(`Neznámý formát objektů: ${d.format}`);
  return d.objects.map((o) => {
    const oznaceni = o.designations ?? [];
    return {
      klic: o.key, nazev: o.name, druh: o.kind, druhText: d.kinds[o.kind], skupina: o.kind === 'star' ? 'hvezdy' : 'triedr',
      oznaceni, souhvezdi: o.constellation, mag: o.mag, velikost: o.size ?? null, tezsi: Boolean(o.hard), pozn: o.note ?? '', pos: o.pos,
      hledat: [o.name, ...oznaceni, ...(o.aliases ?? []), o.constellation].map(normalizuj),
    };
  });
}

/** Poloha objektu v daném roce pro výpočet: rektascenze v hodinách, deklinace ve stupních. */
export const bod = (o, rok) => ({ ra: o.pos[rok][0] / 15, dec: o.pos[rok][1] });

const bezMezer = (s) => s.replace(/ /g, '');

/** Objekty podle názvu, označení nebo souhvězdí; nezáleží na mezeře (M 31 i M31). Přesná shoda má presne: true. */
export function najdi(seznam, text) {
  const dotaz = normalizuj(text), spojeny = bezMezer(dotaz);
  if (!dotaz) return [];
  return seznam.filter((o) => o.hledat.some((n) => n.includes(` ${dotaz}`) || bezMezer(n).startsWith(spojeny)))
    .map((o) => ({ ...o, presne: o.hledat.some((n) => bezMezer(n) === spojeny) }));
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
