import { useState } from 'react';
import { getClubLogoUrl } from '../data/clubLogos.js';

// Renders the club's real logo from the CDN directly in the user's browser,
// with a clean SVG crest fallback if the image fails to load.
export default function TeamLogo({ team, size = 'md', sport = 'football' }) {
  const [failed, setFailed] = useState(false);
  const name = team?.short || team?.short_name || team?.name?.slice(0, 3)?.toUpperCase() || '??';
  const color = team?.color || '#e11d48';
  const dim = size === 'lg' ? 56 : size === 'sm' ? 24 : 32;
  const fontSize = size === 'lg' ? 16 : size === 'sm' ? 8 : 10;
  const url = sport !== 'tennis' ? getClubLogoUrl(name, sport) : null;

  if (url && !failed) {
    return (
      <img
        src={url}
        alt={team?.name || name}
        width={dim}
        height={dim}
        onError={() => setFailed(true)}
        className="shrink-0 object-contain drop-shadow"
        style={{ width: dim, height: dim }}
      />
    );
  }

  if (sport === 'tennis') {
    return (
      <svg width={dim} height={dim} viewBox="0 0 40 40" className="shrink-0 drop-shadow" aria-label={name}>
        <circle cx="20" cy="20" r="18" fill={color} stroke="#ffffff" strokeWidth="2" />
        <path d="M8 12 C16 18, 16 22, 8 28" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
        <path d="M32 12 C24 18, 24 22, 32 28" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
        <text x="20" y="20" textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontWeight="900" fontSize={fontSize} fontFamily="system-ui, sans-serif">
          {name.slice(0, 3)}
        </text>
      </svg>
    );
  }

  return (
    <svg width={dim} height={dim} viewBox="0 0 40 44" className="shrink-0 drop-shadow" aria-label={name}>
      <path
        d="M20 2 L37 8 V21 C37 31 29 38 20 42 C11 38 3 31 3 21 V8 Z"
        fill={color}
        stroke="#ffffff"
        strokeWidth="2"
      />
      <text
        x="20"
        y="21"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#ffffff"
        fontWeight="900"
        fontSize={fontSize}
        fontFamily="system-ui, sans-serif"
      >
        {name.slice(0, 3)}
      </text>
    </svg>
  );
}
