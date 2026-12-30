import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, ChevronUp, ChevronDown, Tv } from 'lucide-react';
import { formatClock } from '../api.js';
import { useSlip } from '../context/SlipContext.jsx';
import TeamLogo from './TeamLogo.jsx';

const FAV_KEY = 'oddscore_fav_matches';
function getFavs() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; }
}

const SPORT_EMOJI = { football: '⚽', basketball: '🏀', nhl: '🏒', tennis: '🎾' };

// Bookmaker-style match block: dark navy card, teams + score on the left,
// big yellow 1/X/2 odds across, and an expandable row of extra markets.
export default function MatchCard({ m, compact = false }) {
  const { items, toggle } = useSlip();
  const [fav, setFav] = useState(() => getFavs().includes(m.id));
  const [open, setOpen] = useState(false);

  const toggleFav = (e) => {
    e.preventDefault();
    const cur = getFavs();
    const next = cur.includes(m.id) ? cur.filter((id) => id !== m.id) : [...cur, m.id];
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
    setFav(next.includes(m.id));
  };

  const isLive = m.status === 'live' || m.status === 'paused';
  const isFinished = m.status === 'finished';
  const pm = m.primaryMarket;
  const isSuspended = pm && pm.status !== 'open';
  const matchTitle = `${m.home?.short || m.home?.name} vs ${m.away?.short || m.away?.name}`;
  const hasScore = isLive || isFinished;
  const dateStr = m.scheduledAt
    ? new Date(m.scheduledAt).toLocaleString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';
  const extra = (m.extraMarkets || []).filter((mk) => mk.selections?.length > 0).slice(0, compact ? 1 : 3);
  const canExpand = (m.extraMarkets || []).length > 0 || isFinished;

  const pick = (market, sel) => {
    if (sel.suspended || !sel.odds || isFinished) return;
    toggle({
      matchId: m.id,
      matchStatus: m.status,
      matchTitle,
      marketId: market.id,
      marketName: market.name,
      selectionId: sel.id,
      label: sel.label,
      odds: sel.odds,
    });
  };

  const OddsCell = ({ market, sel, wide }) => {
    const active = items.some((i) => i.selectionId === sel.id);
    const disabled = sel.suspended || !sel.odds || isFinished || (market.status && market.status !== 'open');
    return (
      <button
        onClick={() => pick(market, sel)}
        disabled={disabled}
        className={`odds-btn ${active ? 'active' : ''} ${disabled ? 'opacity-40 cursor-not-allowed' : ''} ${wide ? 'flex-1 min-w-0' : ''}`}
      >
        <span className={`text-[10px] font-medium truncate max-w-full ${active ? 'text-white/80' : 'text-[#161b26]/60'}`}>
          {sel.label}
        </span>
        <span className="text-sm font-black tabular-nums">
          {sel.odds && !sel.suspended ? Number(sel.odds).toFixed(2) : '—'}
        </span>
      </button>
    );
  };

  return (
    <div className="navy-panel shadow-sm border border-[#1f2a42]">
      {/* Competition header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#0d1422] text-[11px]">
        <span className="flex items-center gap-1.5 text-white/60 font-semibold truncate">
          <span>{SPORT_EMOJI[m.sport] || '🏅'}</span>
          <span className="truncate">{m.competition || m.sportName || m.sport}</span>
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {isLive && (
            <Link to={`/match/${m.id}`} className="flex items-center gap-1 text-[#ff5561] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ff5561] live-dot" />
              {m.status === 'paused' ? 'Pause' : formatClock(m.clockSeconds, m.period, m.sport)}
              <Tv className="w-3 h-3 ml-0.5 opacity-70" />
            </Link>
          )}
          {isFinished && <span className="text-white/50 font-semibold">Terminé</span>}
          {!isLive && !isFinished && <span className="text-white/50">{dateStr}</span>}
          <button onClick={toggleFav} title="Favori" className="text-white/40 hover:text-[#ffd200] transition">
            <Star className={`w-3.5 h-3.5 ${fav ? 'fill-[#ffd200] text-[#ffd200]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Teams + odds row */}
      <div className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
        <Link to={`/match/${m.id}`} className="flex-1 min-w-0 grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 group">
          <div className="flex items-center gap-2 min-w-0">
            <TeamLogo team={m.home} size="sm" sport={m.sport} />
            <span className="text-[13px] font-bold text-white truncate group-hover:text-[#ffd200] transition">{m.home?.name}</span>
          </div>
          <span className={`text-[13px] font-black tabular-nums ${isLive ? 'text-[#ffd200]' : 'text-white/50'}`}>
            {hasScore ? m.homeScore : ''}
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <TeamLogo team={m.away} size="sm" sport={m.sport} />
            <span className="text-[13px] font-bold text-white truncate group-hover:text-[#ffd200] transition">{m.away?.name}</span>
          </div>
          <span className={`text-[13px] font-black tabular-nums ${isLive ? 'text-[#ffd200]' : 'text-white/50'}`}>
            {hasScore ? m.awayScore : ''}
          </span>
        </Link>

        <div className="flex items-stretch gap-1.5 sm:w-[52%] shrink-0">
          {pm && pm.selections?.length > 0 ? (
            isSuspended ? (
              <div className="flex-1 text-[11px] text-center py-2 rounded-md bg-white/5 border border-white/10 text-white/50 font-semibold">
                Marché suspendu
              </div>
            ) : (
              pm.selections.map((sel) => (
                <OddsCell key={sel.id} market={pm} sel={sel} wide />
              ))
            )
          ) : (
            <Link
              to={`/match/${m.id}`}
              className="flex-1 text-[11px] text-center py-2 rounded-md bg-white/5 border border-white/10 hover:border-[#ffd200]/60 text-white/70 hover:text-white transition font-semibold"
            >
              Voir les cotes →
            </Link>
          )}
        </div>
      </div>

      {/* Extra market (compact view) */}
      {compact && extra[0] && (
        <div className="px-3 pb-2.5 flex items-center gap-1.5">
          <span className="text-[10px] text-white/40 font-semibold uppercase tracking-wide truncate w-32 shrink-0">{extra[0].name}</span>
          {extra[0].selections.slice(0, 3).map((sel) => (
            <OddsCell key={sel.id} market={extra[0]} sel={sel} wide />
          ))}
        </div>
      )}

      {/* Expandable extra markets */}
      {canExpand && (
        <div className="border-t border-white/5">
          <button
            onClick={() => setOpen((v) => !v)}
            className="w-full flex items-center justify-center gap-1 py-1.5 text-[11px] font-semibold text-white/50 hover:text-[#ffd200] transition"
          >
            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {open ? 'Réduire' : `Plus de marchés (${(m.extraMarkets || []).length})`}
          </button>
          {open && (
            <div className="px-3 pb-3 space-y-2">
              {(m.extraMarkets || []).map((mk) => (
                <div key={mk.id}>
                  <div className="text-[10px] text-white/40 font-semibold uppercase tracking-wide mb-1">{mk.name}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {mk.selections.slice(0, 6).map((sel) => (
                      <OddsCell key={sel.id} market={mk} sel={sel} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
