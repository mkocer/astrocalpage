// Místní čas zvoleného místa (ne telefonu). Bez DOM.

const formaty = new Map();
function format(tz) {
  if (!formaty.has(tz)) {
    formaty.set(tz, new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    }));
  }
  return formaty.get(tz);
}

/** Sekundy UTC → {rok, mesic, den, h, min, s} v pásmu tz. */
export function mistni(cas, tz) {
  const c = {};
  for (const p of format(tz).formatToParts(new Date(Math.floor(cas) * 1000))) c[p.type] = Number(p.value);
  return { rok: c.year, mesic: c.month, den: c.day, h: c.hour, min: c.minute, s: c.second };
}

/** Poledne místního času daného dne → sekundy UTC. */
export function poledne(datum, tz) {
  const cil = Date.UTC(datum.rok, datum.mesic - 1, datum.den, 12) / 1000;
  let t = cil;
  for (let i = 0; i < 2; i++) {
    const m = mistni(t, tz);
    t += cil - Date.UTC(m.rok, m.mesic - 1, m.den, m.h, m.min, m.s) / 1000;
  }
  return t;
}

export function posunDen(datum, dni) {
  const d = new Date(Date.UTC(datum.rok, datum.mesic - 1, datum.den + dni));
  return { rok: d.getUTCFullYear(), mesic: d.getUTCMonth() + 1, den: d.getUTCDate() };
}

/** Datum pro systémový výběr (2026-12-07) a zpět; neplatné nebo prázdné je null. */
export const doIso = (d) => `${d.rok}-${String(d.mesic).padStart(2, '0')}-${String(d.den).padStart(2, '0')}`;
export function zIso(text) {
  const [, rok, mesic, den] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text)?.map(Number) ?? [];
  const d = rok ? posunDen({ rok, mesic, den }, 0) : null;
  return d && doIso(d) === text ? d : null;
}

/** Den, ke kterému patří večer v daném čase: dopoledne ještě ten včerejší. */
export function denVecera(cas, tz) {
  const m = mistni(cas, tz);
  return posunDen(m, m.h < 12 ? -1 : 0);
}

/** Čas zaokrouhlený na minuty, např. 4:05. */
export function hodiny(cas, tz) {
  const m = mistni(cas + 30, tz);
  return `${m.h}:${String(m.min).padStart(2, '0')}`;
}

/** Kolik je hodin: jako na hodinách telefonu, bez zaokrouhlení nahoru. */
export const naHodinach = (cas, tz) => hodiny(Math.floor(cas / 60) * 60, tz);

/** Posun pásma proti UTC v minutách. */
export function posunPasma(cas, tz) {
  const m = mistni(cas, tz);
  return Math.round((Date.UTC(m.rok, m.mesic - 1, m.den, m.h, m.min, m.s) / 1000 - Math.floor(cas)) / 60);
}

const DNY = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];
export function popisDne(d) {
  const den = new Date(Date.UTC(d.rok, d.mesic - 1, d.den)).getUTCDay();
  return `${DNY[den]} ${d.den}. ${d.mesic}. ${d.rok}`;
}
