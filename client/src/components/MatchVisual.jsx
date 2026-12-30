import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { formatClock } from '../api.js';
import TeamLogo from './TeamLogo.jsx';

// Deterministic pseudo-random from a seed so the puck/ball position animates
// smoothly without flickering on every re-render.
function seeded(seed) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function Rink({ sport }) {
  if (sport === 'nhl') {
    return (
      <g>
        <rect x="20" y="20" width="820" height="320" rx="60" fill="url(#iceGrad)" stroke="#c9d4e0" strokeWidth="3" />
        {/* Blue lines */}
        <line x1="290" y1="22" x2="290" y2="338" stroke="#1f6fd1" strokeWidth="7" />
        <line x1="570" y1="22" x2="570" y2="338" stroke="#1f6fd1" strokeWidth="7" />
        {/* Red center line */}
        <line x1="430" y1="22" x2="430" y2="338" stroke="#d62839" strokeWidth="4" />
        {/* Center circle */}
        <circle cx="430" cy="180" r="42" fill="none" stroke="#1f6fd1" strokeWidth="3" />
        <circle cx="430" cy="180" r="4" fill="#1f6fd1" />
        {/* Faceoff circles */}
        {[[130, 90], [130, 270], [730, 90], [730, 270]].map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r="46" fill="none" stroke="#d62839" strokeWidth="2.5" opacity="0.75" />
            <circle cx={cx} cy={cy} r="3" fill="#d62839" opacity="0.8" />
            <line x1={cx - 14} y1={cy} x2={cx + 14} y2={cy} stroke="#d62839" strokeWidth="1.5" opacity="0.5" />
            <line x1={cx} y1={cy - 14} x2={cx} y2={cy + 14} stroke="#d62839" strokeWidth="1.5" opacity="0.5" />
          </g>
        ))}
        {/* Neutral zone dots */}
        {[[260, 100], [260, 260], [600, 100], [600, 260]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="4" fill="#d62839" opacity="0.6" />
        ))}
        {/* Goals */}
        <rect x="8" y="150" width="22" height="60" rx="4" fill="#dbe4ee" stroke="#9fb0c3" strokeWidth="2" />
        <rect x="830" y="150" width="22" height="60" rx="4" fill="#dbe4ee" stroke="#9fb0c3" strokeWidth="2" />
        <path d="M10 152 L26 156 M10 208 L26 204 M10 170 L26 170 M10 190 L26 190" stroke="#9fb0c3" strokeWidth="1.2" />
        <path d="M850 152 L834 156 M850 208 L834 204 M850 170 L834 170 M850 190 L834 190" stroke="#9fb0c3" strokeWidth="1.2" />
        <defs>
          <radialGradient id="iceGrad" cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#f1f6fb" />
            <stop offset="100%" stopColor="#dbe5f0" />
          </radialGradient>
        </defs>
      </g>
    );
  }
  if (sport === 'basketball') {
    return (
      <g>
        <rect x="20" y="20" width="820" height="320" rx="16" fill="#c98a45" stroke="#a06a30" strokeWidth="4" />
        <rect x="34" y="34" width="792" height="292" fill="none" stroke="#fff" strokeWidth="2" opacity="0.85" />
        <line x1="430" y1="34" x2="430" y2="326" stroke="#fff" strokeWidth="2.5" opacity="0.9" />
        <circle cx="430" cy="180" r="50" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.9" />
        {/* Keys & 3pt arcs */}
        <rect x="34" y="110" width="130" height="140" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.9" />
        <rect x="696" y="110" width="130" height="140" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.9" />
        <path d="M164 34 A 190 190 0 0 1 164 326" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.9" />
        <path d="M696 34 A 190 190 0 0 0 696 326" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.9" />
        {/* Hoops */}
        <circle cx="52" cy="180" r="9" fill="none" stroke="#ff5722" strokeWidth="3" />
        <circle cx="808" cy="180" r="9" fill="none" stroke="#ff5722" strokeWidth="3" />
        <line x1="34" y1="170" x2="34" y2="190" stroke="#fff" strokeWidth="4" />
        <line x1="826" y1="170" x2="826" y2="190" stroke="#fff" strokeWidth="4" />
      </g>
    );
  }
  if (sport === 'tennis') {
    return (
      <g>
        <rect x="20" y="20" width="820" height="320" rx="10" fill="#2f7d4f" stroke="#1f5c39" strokeWidth="4" />
        <rect x="60" y="50" width="740" height="260" fill="#2f9e5e" stroke="#fff" strokeWidth="3" />
        <line x1="430" y1="50" x2="430" y2="310" stroke="#fff" strokeWidth="2" strokeDasharray="6 4" />
        <line x1="430" y1="50" x2="430" y2="310" stroke="#fff" strokeWidth="4" />
        <line x1="110" y1="50" x2="110" y2="310" stroke="#fff" strokeWidth="2.5" />
        <line x1="750" y1="50" x2="750" y2="310" stroke="#fff" strokeWidth="2.5" />
        <line x1="110" y1="180" x2="750" y2="180" stroke="#fff" strokeWidth="2.5" />
      </g>
    );
  }
  // football
  return (
    <g>
      <rect x="20" y="20" width="820" height="320" rx="6" fill="#2f8f4e" />
      {Array.from({ length: 10 }).map((_, i) => (
        <rect key={i} x={20 + i * 82} y="20" width="41" height="320" fill={i % 2 ? '#339a56' : '#2f8f4e'} />
      ))}
      <rect x="34" y="34" width="792" height="292" fill="none" stroke="#fff" strokeWidth="3" opacity="0.9" />
      <line x1="430" y1="34" x2="430" y2="326" stroke="#fff" strokeWidth="3" opacity="0.9" />
      <circle cx="430" cy="180" r="52" fill="none" stroke="#fff" strokeWidth="3" opacity="0.9" />
      <rect x="34" y="110" width="100" height="140" fill="none" stroke="#fff" strokeWidth="3" opacity="0.9" />
      <rect x="726" y="110" width="100" height="140" fill="none" stroke="#fff" strokeWidth="3" opacity="0.9" />
      <rect x="10" y="140" width="24" height="80" fill="none" stroke="#fff" strokeWidth="3" opacity="0.9" />
      <rect x="826" y="140" width="24" height="80" fill="none" stroke="#fff" strokeWidth="3" opacity="0.9" />
    </g>
  );
}

// Immersive match header: arena visual with live puck/ball, score, clock and
// "Team en attaque" caption — inspired by a sports broadcast overlay.
export default function MatchVisual({ match, home, away, summary, events = [], onClose }) {
  const isLive = match.status === 'live';
  const isPaused = match.status === 'paused';
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!isLive) return undefined;
    const t = setInterval(() => setTick((v) => v + 1), 900);
    return () => clearInterval(t);
  }, [isLive]);

  const seed = (match.clockSeconds || 0) / 3 + tick;
  // Attacking side: football possession, otherwise last event's team, else score leader.
  let attacking = 'home';
  if (summary?.possession) attacking = summary.possession.home >= summary.possession.away ? 'home' : 'away';
  else {
    const lastEv = events.length ? events[events.length - 1] : null;
    if (lastEv?.teamId === home?.id) attacking = 'home';
    else if (lastEv?.teamId === away?.id) attacking = 'away';
    else attacking = match.homeScore >= match.awayScore ? 'home' : 'away';
  }
  const attackTeam = attacking === 'home' ? home : away;

  // Puck / ball position moves inside the rink along a smooth seeded path.
  const progress = Math.min(1, Math.max(0.08, (match.clockSeconds || 0) / Math.max(1, (match.periodLength || 2700) * (match.currentPeriod || 1))));
  const dir = attacking === 'home' ? 1 : -1;
  const baseX = attacking === 'home' ? 250 + progress * 420 : 610 - progress * 420;
  const bx = Math.max(70, Math.min(800, baseX + (seeded(seed) - 0.5) * 110));
  const by = 110 + seeded(seed + 4.2) * 140;

  const scoreVisible = match.status === 'live' || match.status === 'paused' || match.status === 'finished';

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#0b1020] shadow-lg">
      {/* Header bar */}
      <div className="absolute top-0 inset-x-0 z-10 flex items-center justify-between px-3 sm:px-5 py-2.5 bg-gradient-to-b from-black/70 to-transparent">
        <div className="flex items-center gap-2 min-w-0">
          {onClose ? (
            <button onClick={onClose} className="p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white shrink-0" title="Fermer">
              <X className="w-4 h-4" />
            </button>
          ) : (
            <Link to={`/match/${match.id}`} className="p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white shrink-0">
              <X className="w-4 h-4" />
            </Link>
          )}
          <TeamLogo team={home} size="sm" sport={match.sport} />
          <span className="text-white font-bold text-xs sm:text-sm truncate">{home?.name}</span>
        </div>
        <div className="text-center shrink-0 px-2">
          <div className="text-white font-black text-lg sm:text-2xl leading-none tabular-nums">
            {scoreVisible ? `${match.homeScore} : ${match.awayScore}` : '0 : 0'}
          </div>
          <div className="text-white/80 text-[10px] sm:text-xs font-semibold mt-0.5">
            {isLive ? `${match.currentPeriod === 1 ? '1er' : `${match.currentPeriod}e`} · ${formatClock(match.clockSeconds, match.currentPeriod, match.sport)}` : isPaused ? 'Pause' : match.status === 'finished' ? 'Terminé' : 'À venir'}
          </div>
        </div>
        <div className="flex items-center gap-2 min-w-0 justify-end">
          <span className="text-white font-bold text-xs sm:text-sm truncate">{away?.name}</span>
          <TeamLogo team={away} size="sm" sport={match.sport} />
        </div>
      </div>

      {/* Arena visual */}
      <svg viewBox="0 0 860 360" className="w-full h-auto block" preserveAspectRatio="xMidYMid slice">
        <rect x="0" y="0" width="860" height="360" fill="#0e1424" />
        {/* Crowd/stadium vignette */}
        <rect x="0" y="0" width="860" height="360" fill="url(#stadiumGrad)" opacity="0.55" />
        <Rink sport={match.sport} />
        {/* Moving ball / puck */}
        <circle cx={bx} cy={by} r="6" fill={match.sport === 'nhl' ? '#111111' : '#ffffff'} stroke={match.sport === 'nhl' ? '#444' : '#e11d48'} strokeWidth="2" />
        <circle cx={bx} cy={by} r="11" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.55" className="live-dot" />
        {/* Attack overlay */}
        <g>
          <rect x="360" y="158" width="170" height="46" rx="8" fill="rgba(9,14,28,0.72)" />
          <text x="445" y="178" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="15" fontFamily="system-ui, sans-serif">
            {attackTeam?.name?.length > 16 ? attackTeam.name.slice(0, 15) + '…' : attackTeam?.name}
          </text>
          <text x="445" y="195" textAnchor="middle" fill="#ffd200" fontWeight="700" fontSize="11" fontFamily="system-ui, sans-serif">
            {isLive ? 'En attaque' : 'Prêt à jouer'}
          </text>
        </g>
        <defs>
          <radialGradient id="stadiumGrad" cx="50%" cy="50%" r="75%">
            <stop offset="55%" stopColor="transparent" />
            <stop offset="100%" stopColor="#000000" />
          </radialGradient>
        </defs>
      </svg>

      {/* Bottom gradient fade */}
      <div className="absolute bottom-0 inset-x-0 h-12 bg-gradient-to-t from-[#0b1020] to-transparent pointer-events-none" />
    </div>
  );
}
