// Měsíce planet viditelné triedrem: čtyři Galileovy měsíce Jupiteru a Titan u Saturnu. Bez DOM.
// Kruhové dráhy v rovině rovníku planety, střední pohyb a poloha k 1. 1. 2026 proložené efemeridami
// JPL Horizons 2025–2035. Odchylka do 10″ (Titan 11″), na mapě je pixel při nejbližším přiblížení asi 30″.

import { RAD } from './efemerida.js';

const T0 = 2461041.5;          // 1. 1. 2026 0 h, juliánské datum
const SVETLO = 299792.458;     // km/s

// pól rovníku planety (rektascenze, deklinace ve stupních, IAU)
const POLY = { jupiter: [268.056595, 64.495303], saturn: [40.589, 83.537] };

// klíč, název, poloměr dráhy v km, poloha u0 ve stupních, střední pohyb °/den, jasnost
export const MESICE = {
  jupiter: [
    ['io', 'Io', 421766, 332.8408, 203.4889582, 5.0],
    ['europa', 'Europa', 671084, 279.5649, 101.3747299, 5.3],
    ['ganymedes', 'Ganymedes', 1070431, 342.9346, 50.3176130, 4.6],
    ['callisto', 'Callisto', 1882800, 90.6469, 21.5710831, 5.6],
  ],
  saturn: [['titan', 'Titan', 1222352, 209.8274, 22.5769706, 8.4]],
};

// osy roviny rovníku: N k výstupnímu uzlu na zemském rovníku, Q kolmo v rovině
const OSY = Object.fromEntries(Object.entries(POLY).map(([k, [a, d]]) => {
  const P = [Math.cos(d * RAD) * Math.cos(a * RAD), Math.cos(d * RAD) * Math.sin(a * RAD), Math.sin(d * RAD)];
  const n = Math.hypot(P[0], P[1]), N = [-P[1] / n, P[0] / n, 0];
  const Q = [P[1] * N[2] - P[2] * N[1], P[2] * N[0] - P[0] * N[2], P[0] * N[1] - P[1] * N[0]];
  return [k, [N, Q]];
}));

/**
 * Měsíce planety: vektor od pozorovatele v km (stejná soustava jako vPlanety), název a jasnost.
 * vPlanety je vektor planety od pozorovatele v km; poloha měsíce se bere v čase, kdy z něj vyšlo světlo.
 */
export function mesicePlanety(planeta, cas, vPlanety) {
  const seznam = MESICE[planeta];
  if (!seznam) return [];
  const [N, Q] = OSY[planeta], dni = (cas - Math.hypot(...vPlanety) / SVETLO) / 86400 + 2440587.5 - T0;
  return seznam.map(([klic, nazev, a, u0, n, mag]) => {
    const u = (u0 + n * dni) * RAD, c = a * Math.cos(u), s = a * Math.sin(u);
    return { klic, nazev, mag, v: [0, 1, 2].map((i) => vPlanety[i] + c * N[i] + s * Q[i]) };
  });
}
