// Kotouč Měsíce s osvětlenou částí podle skutečnosti.

/**
 * osvetleni 0–1 je podíl osvětlené plochy, natoceni úhel ve stupních od svislice vzhůru po směru hodin,
 * kterým směrem leží střed osvětleného okraje.
 */
export function diskMesice(x, y, r, osvetleni, natoceni) {
  // osvětlená půlka vpravo, rozhraní je půlelipsa s vodorovnou poloosou r·|1 − 2k|
  const b = r * (1 - 2 * osvetleni);
  const R = r.toFixed(2);
  const svetlo = `M0-${R}A${R} ${R} 0 0 1 0 ${R}A${Math.abs(b).toFixed(2)} ${R} 0 0 ${b > 0 ? 0 : 1} 0-${R}Z`;
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(natoceni - 90).toFixed(1)})">`
    + `<circle r="${R}" class="mesic-stin"/><path d="${svetlo}" class="mesic-svetlo"/><circle r="${R}" class="mesic-okraj"/></g>`;
}
