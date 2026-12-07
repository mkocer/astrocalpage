// Registrace service workeru a přechod na novou verzi. Samostatný skript, aby fungoval i při chybě ve zbytku aplikace.
// Nová verze se zapne sama, jakmile je celá stažená. Stránka se hned načte znovu, jen když s ní zatím nikdo nepracuje,
// jinak to nabídne lištou. Nejpozději další otevření už je nové.

const sw = navigator.serviceWorker;

async function spust() {
  let poprve = !sw.controller, pouzivana = false;
  for (const u of ['pointerdown', 'keydown']) addEventListener(u, () => { pouzivana = true; }, { once: true, capture: true });

  sw.addEventListener('controllerchange', () => {
    if (poprve) {
      poprve = false;
      // prohlížeč mohl smíchat novou stránku se starými skripty z mezipaměti; pak chybí číslo verze
      if (!document.getElementById('verze').textContent) location.reload();
    } else if (pouzivana) {
      document.getElementById('nova-verze').hidden = false;
    } else {
      location.reload();
    }
  });
  document.getElementById('nacist-verzi').addEventListener('click', () => location.reload());

  const r = await sw.register('sw.js', { updateViaCache: 'none' });
  // samotná registrace novou verzi nehledá; aplikace na ploše iPhonu se navíc nezavírá, proto i při návratu do ní
  const zkontroluj = () => { if (!document.hidden) r.update().catch(() => {}); };
  zkontroluj();
  document.addEventListener('visibilitychange', zkontroluj);
}

if (sw && location.protocol.startsWith('http')) spust().catch((e) => console.error(e));
