import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Trophy, Sparkles, ChevronLeft, ChevronRight, Database } from 'lucide-react';
import { api, formatClock } from '../api.js';
import { socket } from '../socket.js';
import MatchCard from '../components/MatchCard.jsx';
import Sidebar from '../components/Sidebar.jsx';
import TeamLogo from '../components/TeamLogo.jsx';
import { useSlip } from '../context/SlipContext.jsx';

const SPORT_FILTERS = [
  { key: 'all', label: 'Tout' },
  { key: 'nhl', label: 'Hockey sur glace', emoji: '🏒' },
  { key: 'basketball', label: 'Basketball', emoji: '🏀' },
  { key: 'football', label: 'Football', emoji: '⚽' },
  { key: 'tennis', label: 'Tennis', emoji: '🎾' },
];

// "Le Top" : bandeau horizontal des matchs en direct (ou à venir) avec cote sur le favori.
function TopCarousel({ matches }) {
  const { items, toggle } = useSlip();
  const [idx, setIdx] = useState(0);
  const list = matches.slice(0, 8);
  if (!list.length) return null;

  const visible = list.slice(idx, idx + 3).concat(idx + 3 > list.length ? list.slice(0, Math.max(0, idx + 3 - list.length)) : []);

  const shift = (dir) => {
    setIdx((v) => (v + dir + list.length) % list.length);
  };

  return (
    <div className="relative">
      <div className="grid md:grid-cols-3 gap-2.5">
        {visible.slice(0, 3).map((m) => {
          const pm = m.primaryMarket;
          const fav = pm?.selections ? pm.selections.slice().sort((a, b) => Number(b.odds) - Number(a.odds)).slice(-1)[0] : null;
          const isLive = m.status === 'live' || m.status === 'paused';
          const active = fav && items.some((i) => i.selectionId === fav.id);
          return (
            <div key={m.id} className="card p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px]">
                <Link to={`/match/${m.id}`} className="text-zinc-500 font-semibold truncate hover:text-zinc-800">
                  {m.competition}
                </Link>
                {isLive ? (
                  <span className="flex items-center gap-1 text-[#d81f2a] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#d81f2a] live-dot" />
                    {formatClock(m.clockSeconds, m.period, m.sport)}
                  </span>
                ) : (
                  <span className="text-zinc-400">{m.scheduledAt ? new Date(m.scheduledAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) : ''}</span>
                )}
              </div>
              <Link to={`/match/${m.id}`} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <TeamLogo team={m.home} size="sm" sport={m.sport} />
                  <span className="text-sm font-bold truncate">{m.home?.short || m.home?.name}</span>
                </div>
                <span className="text-xs font-black text-zinc-400 tabular-nums shrink-0">
                  {isLive || m.status === 'finished' ? `${m.homeScore}-${m.awayScore}` : 'vs'}
                </span>
                <div className="flex items-center gap-2 min-w-0 justify-end">
                  <span className="text-sm font-bold truncate">{m.away?.short || m.away?.name}</span>
                  <TeamLogo team={m.away} size="sm" sport={m.sport} />
                </div>
              </Link>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-100">
                <span className="text-[11px] text-zinc-500 truncate">{pm?.name || 'Vainqueur'}</span>
                {fav && (
                  <button
                    onClick={() => toggle({
                      matchId: m.id, matchStatus: m.status,
                      matchTitle: `${m.home?.short} vs ${m.away?.short}`,
                      marketId: pm.id, marketName: pm.name,
                      selectionId: fav.id, label: fav.label, odds: fav.odds,
                    })}
                    disabled={!fav.odds || fav.suspended}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-black transition ${
                      active ? 'bg-[#d81f2a] text-white' : 'bg-[#ffd200] hover:bg-[#ffe04d] text-[#161b26]'
                    } disabled:opacity-40`}
                  >
                    {fav.label}
                    <span className="tabular-nums">{fav.odds ? Number(fav.odds).toFixed(2) : '—'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {list.length > 3 && (
        <>
          <button onClick={() => shift(-1)} className="hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 w-7 h-7 items-center justify-center rounded-full bg-white shadow border border-zinc-200 hover:bg-zinc-50">
            <ChevronLeft className="w-4 h-4 text-zinc-700" />
          </button>
          <button onClick={() => shift(1)} className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 w-7 h-7 items-center justify-center rounded-full bg-white shadow border border-zinc-200 hover:bg-zinc-50">
            <ChevronRight className="w-4 h-4 text-zinc-700" />
          </button>
        </>
      )}
    </div>
  );
}

export default function HomePage() {
  const [live, setLive] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [competitions, setCompetitions] = useState([]);
  const [dataStatus, setDataStatus] = useState(null);
  const [sportFilter, setSportFilter] = useState('all');
  const [competitionFilter, setCompetitionFilter] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api('/matches/live'),
      api('/matches/upcoming?limit=60'),
      api('/matches/competitions'),
      api('/matches/data-status'),
    ])
      .then(([l, u, c, ds]) => {
        setLive(l);
        setUpcoming(u);
        setCompetitions(c);
        setDataStatus(ds);
      })
      .finally(() => setLoading(false));

    socket.emit('subscribe_live');
    const onLive = (data) => setLive(data);
    socket.on('live_update', onLive);
    return () => {
      socket.emit('unsubscribe_live');
      socket.off('live_update', onLive);
    };
  }, []);

  const passes = (m) =>
    (sportFilter === 'all' || m.sport === sportFilter) &&
    (!competitionFilter || m.competitionId === competitionFilter || m.competition === competitions.find((c) => c.id === competitionFilter)?.name);

  const filteredLive = useMemo(() => live.filter(passes), [live, sportFilter, competitionFilter, competitions]);
  const filteredUpcoming = useMemo(() => upcoming.filter(passes), [upcoming, sportFilter, competitionFilter, competitions]);

  // Group upcoming matches by competition for the bookmaker "bulletin" layout.
  const grouped = useMemo(() => {
    const map = new Map();
    for (const m of filteredUpcoming) {
      const key = m.competition || m.sportName || 'Autres';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(m);
    }
    return [...map.entries()].slice(0, 6);
  }, [filteredUpcoming]);

  const featured = filteredLive.length ? filteredLive : filteredUpcoming;

  return (
    <div className="flex gap-5 items-start">
      <Sidebar activeCompetition={competitionFilter} onPickCompetition={setCompetitionFilter} />

      <div className="flex-1 min-w-0 space-y-4">
        {/* Search + sport pills */}
        <div className="card p-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5 flex-1">
            {SPORT_FILTERS.map((sf) => (
              <button
                key={sf.key}
                onClick={() => setSportFilter(sf.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition ${
                  sportFilter === sf.key
                    ? 'bg-[#121a2b] text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {sf.emoji && <span>{sf.emoji}</span>}
                {sf.label}
              </button>
            ))}
          </div>
          {competitionFilter && (
            <button
              onClick={() => setCompetitionFilter(null)}
              className="text-xs px-2.5 py-1 rounded-full bg-[#fde8ea] text-[#d81f2a] font-semibold"
            >
              {competitions.find((c) => c.id === competitionFilter)?.name} ✕
            </button>
          )}
          <div className="text-xs text-zinc-500">
            <strong className="text-[#d81f2a]">{live.length}</strong> en direct · <strong>{upcoming.length}</strong> à venir
          </div>
        </div>

        {/* Le Top carousel */}
        {!loading && featured.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-black text-base flex items-center gap-2 text-zinc-900">
                <Flame className="w-4 h-4 text-[#d81f2a]" />
                Le Top
              </h2>
              <Link to="/live" className="text-xs font-bold text-[#d81f2a] hover:underline">Tout voir →</Link>
            </div>
            <TopCarousel matches={featured} />
          </section>
        )}

        {/* Live matches */}
        {filteredLive.length > 0 && (
          <section>
            <h2 className="font-black text-base flex items-center gap-2 mb-2 text-zinc-900">
              <span className="w-2 h-2 rounded-full bg-[#d81f2a] live-dot" />
              En direct
              <span className="text-xs font-bold bg-[#d81f2a] text-white px-2 py-0.5 rounded-full">{filteredLive.length}</span>
            </h2>
            <div className="space-y-2">
              {filteredLive.map((m) => <MatchCard key={m.id} m={m} />)}
            </div>
          </section>
        )}

        {/* Upcoming grouped by competition */}
        {loading ? (
          <div className="card p-6 text-center text-sm text-zinc-500">Chargement des matchs…</div>
        ) : grouped.length === 0 ? (
          <div className="card p-8 text-center text-sm text-zinc-500">
            Aucun match à venir pour ce filtre.
          </div>
        ) : (
          grouped.map(([compName, matches]) => (
            <section key={compName} className="card overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#121a2b] text-white">
                <h2 className="font-black text-sm flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#ffd200]" />
                  {compName}
                </h2>
                <span className="text-[11px] text-white/50">{matches.length} matchs</span>
              </div>
              <div className="divide-y divide-zinc-100">
                {matches.slice(0, 8).map((m) => <MatchCard key={m.id} m={m} />)}
              </div>
              {matches.length > 8 && (
                <div className="px-4 py-2 text-center text-xs text-zinc-500 bg-zinc-50">
                  +{matches.length - 8} autres matchs — <Link to={`/sports/${matches[0].sport}`} className="text-[#d81f2a] font-semibold hover:underline">voir tout</Link>
                </div>
              )}
            </section>
          ))
        )}

        {/* Data provenance */}
        {dataStatus && (
          <div className="card p-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
            <div className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-zinc-400" />
              <span>
                Source active : <strong className="text-zinc-700">Base locale statique</strong> ({dataStatus.counts.teams} équipes, {dataStatus.counts.players} joueurs, calendrier fictif).
              </span>
            </div>
            <span>API externes : non connectées</span>
          </div>
        )}
      </div>
    </div>
  );
}
