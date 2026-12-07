// Noční červený režim. Uložená volba platí už při načítání stránky (krátký skript v hlavičce index.html).

const KLIC = 'astrocal-cervena';
const koren = document.documentElement, tlacitko = document.getElementById('rezim');

function nastav(cervena) {
  if (cervena) koren.dataset.rezim = 'cervena'; else delete koren.dataset.rezim;
  tlacitko.setAttribute('aria-pressed', cervena);
  // lišta telefonu kolem stránky
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(koren).getPropertyValue('--noc').trim();
}

export function nocniRezim() {
  nastav(koren.dataset.rezim === 'cervena');
  tlacitko.addEventListener('click', () => {
    const cervena = koren.dataset.rezim !== 'cervena';
    nastav(cervena);
    try { localStorage.setItem(KLIC, cervena ? '1' : '0'); } catch { /* platí do zavření stránky */ }
  });
}
