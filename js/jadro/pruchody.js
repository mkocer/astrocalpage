// Hledání okamžiků, kdy funkce času projde nulou, a úseků, kdy je nezáporná. Bez DOM.

const KROK = 900;

function koren(f, a, b) {
  const dole = f(a) < 0;
  for (let i = 0; i < 22; i++) {
    const c = (a + b) / 2;
    if ((f(c) < 0) === dole) a = c; else b = c;
  }
  return (a + b) / 2;
}

/** Místo největší hodnoty z·f v úseku a–b. */
export function vrchol(f, a, b, z = 1) {
  for (let i = 0; i < 30; i++) {
    const u = a + (b - a) * 0.382, w = a + (b - a) * 0.618;
    if (z * f(u) > z * f(w)) b = w; else a = u;
  }
  return (a + b) / 2;
}

/**
 * Všechny průchody nulou jako [{cas, vzhuru}]. Uvnitř kroku se hledá i krátké překročení,
 * jinak by se ztratila třeba několikaminutová astronomická noc.
 */
export function pruchody(f, od, do_) {
  const v = [];
  let t = od, y = f(od);
  while (t < do_) {
    const t2 = Math.min(do_, t + KROK), y2 = f(t2), dole = y < 0;
    if (dole !== (y2 < 0)) {
      v.push({ cas: koren(f, t, t2), vzhuru: dole });
    } else {
      // vrchol uvnitř kroku může být jen tam, kde funkce u obou krajů míří k nule
      const z = dole ? 1 : -1;
      if (z * (f(t + 1) - y) > 0 && z * (f(t2 - 1) - y2) > 0) {
        const e = vrchol(f, t, t2, z);
        if ((f(e) < 0) !== dole) {
          v.push({ cas: koren(f, t, e), vzhuru: dole }, { cas: koren(f, e, t2), vzhuru: !dole });
        }
      }
    }
    t = t2;
    y = y2;
  }
  return v;
}

/** Úseky [od, do], kdy je f ≥ 0, oříznuté na zadané rozmezí. */
export function useky(f, od, do_) {
  const v = [];
  let zacatek = f(od) >= 0 ? od : null;
  for (const p of pruchody(f, od, do_)) {
    if (p.vzhuru) zacatek = p.cas;
    else if (zacatek !== null) { v.push([zacatek, p.cas]); zacatek = null; }
  }
  if (zacatek !== null) v.push([zacatek, do_]);
  return v;
}

/** Společné části dvou seznamů úseků. */
export function prunik(a, b) {
  const v = [];
  for (const [a0, a1] of a) for (const [b0, b1] of b) {
    const p = Math.max(a0, b0), q = Math.min(a1, b1);
    if (q > p) v.push([p, q]);
  }
  return v.sort((x, y) => x[0] - y[0]);
}
