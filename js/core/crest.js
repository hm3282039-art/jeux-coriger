// Écusson de remplacement, utilisé seulement si le logo local du club est absent.
// Même style pour tous les clubs : carré, cercle aux couleurs du club, initiales. Déterministe (aucun aléatoire).
// Ce ne sont pas les logos officiels des clubs.

const isLight = (hex) => {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
};

export function crestSvg(team, size = 26) {
  const [c1, c2] = team.colors;
  const label = team.short.slice(0, 3).toUpperCase();
  const ink = isLight(c1) ? '#111111' : '#FFFFFF';
  const fontSize = label.length > 2 ? 15 : 19;
  return (
    `<svg class="crest-svg" viewBox="0 0 48 48" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
    `<circle cx="24" cy="24" r="22" fill="${c1}" stroke="${c2}" stroke-width="3"/>` +
    `<circle cx="24" cy="24" r="17.5" fill="none" stroke="${ink}" stroke-opacity="0.22" stroke-width="1"/>` +
    `<text x="24" y="29" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="${fontSize}" fill="${ink}">${label}</text>` +
    `</svg>`
  );
}
