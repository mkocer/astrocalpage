// Noční červený režim. Uložená volba platí už při načítání stránky (krátký skript v hlavičce index.html).
// V červeném režimu displej nezhasíná (Wake Lock), venku se na telefon dívá jen občas.

const KLIC = 'astrocal-cervena';
const koren = document.documentElement, tlacitko = document.getElementById('rezim');
let zamek = null;

async function drzDisplej(cervena) {
  if (!cervena) { zamek?.release().catch(() => {}); zamek = null; return; }
  if (zamek && !zamek.released) return;
  try { zamek = await navigator.wakeLock?.request('screen') ?? null; } catch { /* nepodporuje nebo odmítnuto */ }
}

function nastav(cervena) {
  if (cervena) koren.dataset.rezim = 'cervena'; else delete koren.dataset.rezim;
  tlacitko.setAttribute('aria-pressed', cervena);
  drzDisplej(cervena);
  // lišta telefonu kolem stránky
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(koren).getPropertyValue('--noc').trim();
}

/** Jas červeného režimu (0,4–1,6); 1 je bez filtru. Uloží se v zařízení. */
export function nastavJas(jas) {
  if (jas === 1) koren.style.removeProperty('--jas'); else koren.style.setProperty('--jas', jas);
  try { localStorage.setItem('astrocal-jas', String(jas)); } catch { /* platí do zavření stránky */ }
}
export const jas = () => Number(koren.style.getPropertyValue('--jas')) || 1;

export function nocniRezim() {
  nastav(koren.dataset.rezim === 'cervena');
  // systém zámek při odchodu z aplikace uvolní, po návratu se obnoví
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') drzDisplej(koren.dataset.rezim === 'cervena');
  });
  tlacitko.addEventListener('click', () => {
    const cervena = koren.dataset.rezim !== 'cervena';
    nastav(cervena);
    try { localStorage.setItem(KLIC, cervena ? '1' : '0'); } catch { /* platí do zavření stránky */ }
  });
}
