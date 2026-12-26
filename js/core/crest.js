// Écussons générés (couleurs + initiales). Ce ne sont pas les logos officiels des clubs.

const isLight = (hex) => {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
};

export function crestSvg(team, size = 34) {
  const [c1, c2] = team.colors;
  const label = team.short.slice(0, 3).toUpperCase();
  const ink = isLight(c1) ? '#111111' : '#FFFFFF';
  const fontSize = label.length > 2 ? 10 : 12;
  const height = Math.round((size * 46) / 40);
  return (
    `<svg class="crest-svg" viewBox="0 0 40 46" width="${size}" height="${height}" aria-hidden="true">` +
    `<path d="M20 1 38 7v15c0 12-8 20-18 23C10 42 2 34 2 22V7z" fill="${c1}" stroke="${c2}" stroke-width="3" stroke-linejoin="round"/>` +
    `<text x="20" y="27" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="${fontSize}" fill="${ink}">${label}</text>` +
    `</svg>`
  );
}
