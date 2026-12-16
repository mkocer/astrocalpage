// Střelky v Kompasu podle čidel telefonu, jen orientační: naplocho trojúhelník na kole ukazuje skutečný jih,
// nastojato značka u půlkruhu ukazuje skutečnou vodorovnou. Zapíná a vypíná se klepnutím na písmeno J.

import { RAD } from '../jadro/efemerida.js';
import { alfaKSeveru, magnetickaDeklinace, uhlyStrelky } from '../jadro/hvezdy.js';
import { deklinaceMrizka } from '../data.js';

/** misto() vrací {lat, lon (radiány), rok}; zmena(uhly) se volá nejvýš jednou za snímek. */
export function strelka(misto, zmena) {
  let zapnuto = null;

  async function zapni() {
    if (typeof DeviceOrientationEvent === 'undefined') return false;
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      let odpoved = 'denied';
      try { odpoved = await DeviceOrientationEvent.requestPermission(); } catch { /* zamítnuto */ }
      if (odpoved !== 'granted') return false;
    }
    const absolutni = 'ondeviceorientationabsolute' in window;
    const z = { typ: absolutni ? 'deviceorientationabsolute' : 'deviceorientation', deklinace: 0, uhly: {}, snimek: 0 };
    z.posluchac = (e) => {
      const kurz = e.webkitCompassHeading;
      if (e.beta == null || (kurz == null && (e.alpha == null || !(absolutni || e.absolute)))) return;
      const nove = uhlyStrelky(alfaKSeveru({ alfa: e.alpha, kurz }, z.deklinace), e.beta, e.gamma ?? 0);
      // vyhlazení: chvění ruky a šum kompasu
      for (const k of ['jih', 'vodorovna', 'zrcadlo']) {
        if (nove[k] == null || z.uhly[k] == null) continue;
        const d = ((nove[k] - z.uhly[k] + 540) % 360) - 180;
        nove[k] = z.uhly[k] + d * (Math.abs(d) > 20 ? 0.5 : 0.2);
      }
      z.uhly = nove;
      if (!z.snimek) z.snimek = requestAnimationFrame(() => { z.snimek = 0; if (zapnuto === z) zmena(z.uhly); });
    };
    addEventListener(z.typ, z.posluchac);
    zapnuto = z;
    deklinaceMrizka().then((d) => {
      const m = misto();
      if (zapnuto === z && m) z.deklinace = magnetickaDeklinace(d, m.rok, m.lat / RAD, m.lon / RAD) ?? 0;
    }).catch(() => { /* bez deklinace, je to jen orientační */ });
    return true;
  }

  function vypni() {
    if (!zapnuto) return;
    removeEventListener(zapnuto.typ, zapnuto.posluchac);
    cancelAnimationFrame(zapnuto.snimek);
    zapnuto = null;
    zmena(null);
  }

  return {
    prepni: async () => (zapnuto ? (vypni(), false) : zapni()),
    uhly: () => zapnuto?.uhly ?? null,
  };
}
