// Polohy těles pro zvolené místo z tabulek astrocalu (data/polohy-ROK.json). Bez DOM.
// Časy jsou všude v sekundách UTC od roku 1970, úhly ve stupních.

export const FORMAT = 1;
export const RAD = Math.PI / 180;
const BODU = 8;                         // interpolace z 8 bodů
const ZEME_KM = 6378.137, ZPLOSTENI = 1 / 298.257223563;   // WGS84
export const SKLON_EKLIPTIKY = 23.436 * RAD;

/** Lagrangeova interpolace v posloupnosti s jednotkovým krokem. */
export function interpoluj(a, x) {
  const i = Math.max(0, Math.min(a.length - BODU, Math.floor(x) - BODU / 2 + 1));
  const u = x - i;
  let soucet = 0;
  for (let j = 0; j < BODU; j++) {
    let w = a[i + j];
    for (let k = 0; k < BODU; k++) if (k !== j) w *= (u - k) / (j - k);
    soucet += w;
  }
  return soucet;
}

/** Místo pozorovatele: šířka a délka ve stupních, nadmořská výška v metrech. */
export function pozorovatel(lat, lon, vyska = 0) {
  const f = lat * RAD, h = vyska / 1000;
  const c = 1 / Math.hypot(Math.cos(f), (1 - ZPLOSTENI) * Math.sin(f));
  return {
    lat: f, lon: lon * RAD,
    odOsy: (ZEME_KM * c + h) * Math.cos(f),
    odRovniku: (ZEME_KM * c * (1 - ZPLOSTENI) ** 2 + h) * Math.sin(f),
  };
}

export class Efemerida {
  constructor(tabulka) {
    if (tabulka.format !== FORMAT) throw new Error(`Neznámý formát dat: ${tabulka.format}`);
    this.t = tabulka;
    this.od = tabulka.start;
    this.do = tabulka.start + tabulka.days * 86400;
  }

  /** Geocentrický vektor v km (pravý rovník a ekvinokcium data). */
  geocentricky(teleso, cas) {
    if (!(cas >= this.od && cas <= this.do)) throw new RangeError(`Čas ${cas} je mimo tabulku ${this.t.year}`);
    const b = this.t.bodies[teleso];
    const x = (cas - this.od) / 3600 / b.step_h;
    const q = interpoluj(b.km, x) / this.t.unit;
    return [interpoluj(b.x, x) * q, interpoluj(b.y, x) * q, interpoluj(b.z, x) * q];
  }

  /** Greenwichský hvězdný čas v hodinách (neomezený na 0–24). */
  hvezdnyCas(cas) {
    const s = this.t.sidereal, d = (cas - this.od) / 86400;
    return s.gast0 + (24 + s.rate_h) * d + interpoluj(s.dev_s, d) / 3600;
  }

  /** Místní hvězdný čas v hodinách 0–24. */
  mistniHvezdnyCas(misto, cas) {
    const h = this.hvezdnyCas(cas) + misto.lon / RAD / 15;
    return ((h % 24) + 24) % 24;
  }

  /** Vektor od pozorovatele: těleso z tabulky nebo s vlastní funkcí geocentricky(cas) v km (kometa),
   *  nebo pevný bod oblohy {ra, dec} k ekvinokciu data (bez vzdálenosti). */
  vektor(misto, teleso, cas, c, s) {
    if (teleso.dec !== undefined) {
      const a = teleso.ra * 15 * RAD, d = teleso.dec * RAD;
      return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
    }
    const [x, y, z] = teleso.geocentricky ? teleso.geocentricky(cas) : this.geocentricky(teleso, cas);
    return [x - misto.odOsy * c, y - misto.odOsy * s, z - misto.odRovniku];
  }

  /** Výška a azimut (od severu přes východ) středu tělesa bez refrakce, vzdálenost v km,
   *  rektascenze v hodinách a deklinace (z místa pozorovatele, k ekvinokciu data). */
  poloha(misto, teleso, cas) {
    const l = this.hvezdnyCas(cas) * 15 * RAD + misto.lon, c = Math.cos(l), s = Math.sin(l);
    const [x, y, z] = this.vektor(misto, teleso, cas, c, s), delka = Math.hypot(x, y, z);
    const h = x * c + y * s, v = y * c - x * s;
    const sf = Math.sin(misto.lat), cf = Math.cos(misto.lat);
    return {
      alt: Math.asin((cf * h + sf * z) / delka) / RAD,
      az: (Math.atan2(v, cf * z - sf * h) / RAD + 360) % 360,
      km: teleso.dec !== undefined ? null : delka,
      ra: (Math.atan2(y, x) / RAD / 15 + 24) % 24,
      dec: Math.asin(z / delka) / RAD,
    };
  }

  /** Jasnost planety v magnitudách, u Slunce a Měsíce null. */
  jasnost(teleso, cas) {
    const b = this.t.bodies[teleso];
    if (!b.mag) return null;
    const x = (cas - this.od) / 3600 / b.step_h;
    const i = Math.max(0, Math.min(b.mag.length - 2, Math.floor(x)));
    return b.mag[i] + (b.mag[i + 1] - b.mag[i]) * (x - i);
  }

  /** Osvětlená část Měsíce (0–1) a jestli dorůstá. */
  mesic(cas) {
    const m = this.geocentricky('moon', cas), s = this.geocentricky('sun', cas);
    const dm = Math.hypot(...m), ds = Math.hypot(...s);
    const cosE = (m[0] * s[0] + m[1] * s[1] + m[2] * s[2]) / dm / ds;
    const faze = Math.atan2(ds * Math.sqrt(Math.max(0, 1 - cosE * cosE)), dm - ds * cosE);
    // Měsíc je východně od Slunce, když součin Slunce × Měsíc míří k severnímu pólu ekliptiky
    const ny = s[2] * m[0] - s[0] * m[2], nz = s[0] * m[1] - s[1] * m[0];
    return {
      osvetleni: (1 + Math.cos(faze)) / 2,
      dorusta: nz * Math.cos(SKLON_EKLIPTIKY) - ny * Math.sin(SKLON_EKLIPTIKY) > 0,
    };
  }
}

/**
 * Kterým směrem na obloze leží těleso b od tělesa a: úhel od svislice vzhůru po směru hodin při pohledu na a.
 * Pro Měsíc a Slunce je to směr středu osvětleného okraje, jak ho vidí pozorovatel.
 */
export function smerNaObloze(a, b) {
  const d = (b.az - a.az) * RAD, ha = a.alt * RAD, hb = b.alt * RAD;
  return Math.atan2(Math.sin(d) * Math.cos(hb), Math.sin(hb) * Math.cos(ha) - Math.cos(hb) * Math.sin(ha) * Math.cos(d)) / RAD;
}
