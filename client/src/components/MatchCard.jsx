import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { formatClock } from '../api.js';
import { useSlip } from '../context/SlipContext.jsx';
import TeamLogo from './TeamLogo.jsx';

const FAV_KEY = 'oddscore_fav_matches';
function getFavs() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; }
}

export default function MatchCard({ m }) {
  const { items, toggle } = useSlip();
  const [fav, setFav] = useState(() => getFavs().includes(m.id));
  const toggleFav = (e) => {
    e.preventDefault();
    const cur = getFavs();
    const next = cur.includes(m.id) ? cur.filter((id) => id !== m.id) : [...cur, m.id];
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
    setFav(next.includes(m.id));
  };
  const isLive = m.status === 'live';
  const isPaused = m.status === 'paused';
  const isFinished = m.status === 'finished';
  const dateStr = m.scheduledAt
    ? new Date(m.scheduledAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : '';
  const pm = m.primaryMarket;
  const isSuspended = pm && pm.status !== 'open';
  const matchTitle = `${m.home?.short || m.home?.name} vs ${m.away?.short || m.away?.name}`;

  return (
    <div className="card p-3.5 hover:border-[#e11d48]/60 transition flex flex-col gap-2.5">
      {/* Header */}
      <div className="flex items-center justify-between text-[11px] gap-2">
        <Link to={`/match/${m.id}`} className="text-zinc-400 truncate flex-1">{m.competition || m.sportName || m.sport}</Link>
        <div className="flex items-center gap-1.5 shrink-0">
          {isLive ? (
            <span className="flex items-center gap-1 text-[#e11d48] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#e11d48] animate-pulse" />
              {formatClock(m.clockSeconds, m.period, m.sport)}
            </span>
          ) : isPaused ? (
            <span className="text-amber-400 font-semibold">Pause</span>
          ) : isFinished ? (
            <span className="text-zinc-500 font-semibold">Terminé</span>
          ) : (
            <span className="text-zinc-400">{dateStr}</span>
          )}
          <button
            onClick={toggleFav}
            title={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className="text-zinc-500 hover:text-amber-400 transition"
          >
            <Star className={`w-3.5 h-3.5 ${fav ? 'fill-amber-400 text-amber-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Teams & Score */}
      <Link to={`/match/${m.id}`} className="space-y-1.5 group">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-sm group-hover:text-white min-w-0">
            <TeamLogo team={m.home} size="sm" sport={m.sport} />
            <span className="truncate">{m.home?.name || m.home?.short}</span>
          </div>
          <span className={`font-black text-sm tabular-nums ${isLive ? 'text-white' : 'text-zinc-500'}`}>
            {isLive || isPaused || isFinished ? m.homeScore : ''}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-sm group-hover:text-white min-w-0">
            <TeamLogo team={m.away} size="sm" sport={m.sport} />
            <span className="truncate">{m.away?.name || m.away?.short}</span>
          </div>
          <span className={`font-black text-sm tabular-nums ${isLive ? 'text-white' : 'text-zinc-500'}`}>
            {isLive || isPaused || isFinished ? m.awayScore : ''}
          </span>
        </div>
      </Link>

      {/* Primary market odds */}
      {pm && pm.selections?.length > 0 ? (
        isSuspended ? (
          <div className="text-[11px] text-center py-1.5 rounded-lg bg-amber-950/50 border border-amber-700/40 text-amber-400 font-semibold">
            Marché suspendu
          </div>
        ) : (
          <div className={`grid gap-1.5 ${pm.selections.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {pm.selections.map((sel) => {
              const active = items.some((i) => i.selectionId === sel.id);
              const disabled = sel.suspended || !sel.odds || isFinished;
              const shortLabel = sel.outcome_key?.endsWith('_home')
                ? '1'
                : sel.outcome_key?.endsWith('_draw')
                ? 'N'
                : sel.outcome_key?.endsWith('_away')
                ? '2'
                : sel.label;
              return (
                <button
                  key={sel.id}
                  disabled={disabled}
                  onClick={() =>
                    toggle({
                      matchId: m.id,
                      matchStatus: m.status,
                      matchTitle,
                      marketId: pm.id,
                      marketName: pm.name,
                      selectionId: sel.id,
                      label: sel.label,
                      odds: sel.odds,
                    })
                  }
                  className={`rounded-lg py-1.5 px-2 text-xs border transition flex items-center justify-between gap-1 ${
                    active
                      ? 'bg-[#e11d48] border-[#f43f5e] text-white'
                      : 'bg-[#1a1f29] border-[#272e3b] hover:border-[#e11d48]/80 text-zinc-200'
                  } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <span className={active ? 'text-rose-100' : 'text-zinc-400'}>{shortLabel}</span>
                  <span className="font-black tabular-nums">{sel.odds ? Number(sel.odds).toFixed(2) : '—'}</span>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <Link
          to={`/match/${m.id}`}
          className="text-[11px] text-center py-1.5 rounded-lg bg-[#1a1f29] border border-[#272e3b] hover:border-[#e11d48]/60 text-zinc-400 hover:text-zinc-200 transition"
        >
          Ouvrir la fiche match →
        </Link>
      )}
    </div>
  );
}
