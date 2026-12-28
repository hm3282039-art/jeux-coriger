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
    <div className="mb-4 bg-[#0b0d10] border border-[#252b36] rounded-lg p-3">
      <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
        <span>Évolution des cotes ({ordered.length} points)</span>
        <span>Min <strong className="text-zinc-200">{min.toFixed(2)}</strong> • Max <strong className="text-[#e11d48]">{max.toFixed(2)}</strong></span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28">
        <line x1={pad} y1={pad} x2={W - pad} y2={pad} stroke="#252b36" strokeDasharray="3 3" />
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="#252b36" strokeDasharray="3 3" />
        <polyline fill="none" stroke="#e11d48" strokeWidth="2.5" strokeLinejoin="round" points={points} />
      </svg>
    </div>
  );
}
