// Registrace service workeru a nabídka nové verze. Samostatný skript, aby fungoval i při chybě ve zbytku aplikace.

const lista = document.getElementById('nova-verze');

async function spust() {
  const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const nabidni = () => { if (r.waiting && navigator.serviceWorker.controller) lista.hidden = false; };
  nabidni();
  r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', nabidni));

  let nacist = false;
  document.getElementById('nacist-verzi').addEventListener('click', () => {
    nacist = true;
    if (r.waiting) r.waiting.postMessage('aktualizuj'); else location.reload();
  });
  // při prvním otevření mohl prohlížeč smíchat novou stránku se starými skripty; pak chybí číslo verze a stačí načíst znovu
  const poprve = !navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (nacist || (poprve && !document.getElementById('verze').textContent)) location.reload();
  });

  // aplikace na ploše iPhonu se nezavírá, proto hledat novou verzi i při návratu do ní
  const zkontroluj = () => { if (!document.hidden) r.update().catch(() => {}); };
  document.addEventListener('visibilitychange', zkontroluj);
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) spust().catch((e) => console.error(e));
