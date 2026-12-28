import { Link } from 'react-router-dom';
import { formatClock } from '../api.js';
import TeamLogo from './TeamLogo.jsx';

const SPORT_EMOJI = { football: '⚽', basketball: '🏀', nhl: '🏒', tennis: '🎾' };

export default function MatchCard({ m }) {
  const isLive = m.status === 'live';
  const dateStr = m.scheduledAt
    ? new Date(m.scheduledAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <Link
      to={`/match/${m.id}`}
      className="card p-4 hover:border-[#e11d48]/70 transition block group"
    >
      <div className="flex items-center justify-between text-xs mb-2.5">
        <span className="text-zinc-400 flex items-center gap-1.5">
          <span>{SPORT_EMOJI[m.sport] || '🏟️'}</span>
          <span>{m.competition || m.sportName || m.sport}</span>
        </span>
        {isLive ? (
          <span className="flex items-center gap-1.5 text-[#e11d48] font-bold">
            <span className="w-2 h-2 rounded-full bg-[#e11d48] animate-pulse" />
            LIVE {formatClock(m.clockSeconds, m.period, m.sport)}
          </span>
        ) : m.status === 'finished' ? (
          <span className="text-zinc-500 font-semibold">Terminé</span>
        ) : (
          <span className="text-zinc-400">{dateStr}</span>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm group-hover:text-white">
            <TeamLogo team={m.home} size="sm" sport={m.sport} />
            <span>{m.home?.name || m.home?.short}</span>
          </div>
          <span className={`font-black text-base ${isLive ? 'text-white' : 'text-zinc-500'}`}>
            {isLive || m.status === 'finished' ? m.homeScore : '-'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm group-hover:text-white">
            <TeamLogo team={m.away} size="sm" sport={m.sport} />
            <span>{m.away?.name || m.away?.short}</span>
          </div>
          <span className={`font-black text-base ${isLive ? 'text-white' : 'text-zinc-500'}`}>
            {isLive || m.status === 'finished' ? m.awayScore : '-'}
          </span>
        </div>
      </div>
    </Link>
  );
}
