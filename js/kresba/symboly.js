// Astronomické symboly jako vlastní tahy v poli 20 × 20 se středem v nule.

export const BARVY = {
  sun: '#F2C14E', moon: '#FFF3C8', mercury: '#B8BFCB', venus: '#F4E8C6',
  mars: '#E8836A', jupiter: '#EDB27C', saturn: '#D6CB8E',
};

const TAHY = {
  sun: 'M0-7.5A7.5 7.5 0 1 0 .01-7.5M0-.8A.8.8 0 1 0 .01-.8',
  moon: 'M3.5-8A8 8 0 1 0 3.5 8A10 10 0 0 1 3.5-8Z',
  mercury: 'M0-5A4 4 0 1 0 .01-5M0 3V10M-3.5 6.5H3.5M-4-9.5A4 4.3 0 0 0 4-9.5',
  venus: 'M0-9A5 5 0 1 0 .01-9M0 1V10M-4 5.5H4',
  mars: 'M-2-3A5.3 5.3 0 1 0-1.99-3M1.8-1.5L8-8M3-8H8V-3',
  jupiter: 'M-6-6C-4-10 2-9 1-4C.3-.5-3 2-7 4H7M4-8.5V9.5',
  saturn: 'M-3-10V5M-6.5-6.5H2M-3-.5C0-5 6-3.5 5 1C4.3 4 1.5 5.5 3 8.5C3.8 9.8 5.5 9.3 6 8',
};

export function symbol(k, x = 0, y = 0, meritko = 0.85) {
  return `<path transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${meritko})" d="${TAHY[k]}"`
    + ` fill="${k === 'moon' ? BARVY.moon : 'none'}" stroke="${BARVY[k]}" stroke-width="${(1.9 / meritko).toFixed(2)}"`
    + ' stroke-linecap="round" stroke-linejoin="round"/>';
}

/** Samostatný obrázek symbolu do textu a tabulky; název stojí vždy vedle něj. */
export const ikona = (k) =>
  `<svg class="ikona" viewBox="-11 -11 22 22" width="22" height="22" aria-hidden="true">${symbol(k, 0, 0, 0.9)}</svg>`;
