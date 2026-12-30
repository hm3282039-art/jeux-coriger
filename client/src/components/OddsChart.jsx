// Lightweight SVG line chart for odds history (#25).
export default function OddsChart({ history = [] }) {
  if (!history.length) return null;
  const ordered = history.slice().reverse();
  const vals = ordered.map((h) => Number(h.odds));
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 0.2;
  const W = 520;
  const H = 120;
  const pad = 16;

  const points = ordered
    .map((h, i) => {
      const x = ordered.length === 1 ? W / 2 : pad + (i / (ordered.length - 1)) * (W - pad * 2);
      const y = H - pad - ((Number(h.odds) - min) / span) * (H - pad * 2);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="mb-4 bg-zinc-50 border border-zinc-200 rounded-lg p-3">
      <div className="flex justify-between text-[11px] text-zinc-500 mb-1">
        <span>Évolution des cotes ({ordered.length} points)</span>
        <span>Min <strong className="text-zinc-800">{min.toFixed(2)}</strong> • Max <strong className="text-[#d81f2a]">{max.toFixed(2)}</strong></span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28">
        <line x1={pad} y1={pad} x2={W - pad} y2={pad} stroke="#e4e4e7" strokeDasharray="3 3" />
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="#e4e4e7" strokeDasharray="3 3" />
        <polyline fill="none" stroke="#d81f2a" strokeWidth="2.5" strokeLinejoin="round" points={points} />
      </svg>
    </div>
  );
}
