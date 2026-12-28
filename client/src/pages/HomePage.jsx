import { useEffect, useMemo, useState } from 'react';
import { Flame, Calendar, Trophy, Sparkles, Database } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { socket } from '../socket.js';
import MatchCard from '../components/MatchCard.jsx';

const SPORT_FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'football', label: '⚽ Football' },
  { key: 'basketball', label: '🏀 NBA' },
  { key: 'nhl', label: '🏒 NHL' },
  { key: 'tennis', label: '🎾 Tennis' },
];

export default function HomePage() {
  const [live, setLive] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [competitions, setCompetitions] = useState([]);
  const [dataStatus, setDataStatus] = useState(null);
  const [sportFilter, setSportFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api('/matches/live'),
      api('/matches/upcoming?limit=24'),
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

  const filteredLive = useMemo(
    () => (sportFilter === 'all' ? live : live.filter((m) => m.sport === sportFilter)),
    [live, sportFilter]
  );
  const filteredUpcoming = useMemo(
    () => (sportFilter === 'all' ? upcoming : upcoming.filter((m) => m.sport === sportFilter)),
    [upcoming, sportFilter]
  );
  const recommended = useMemo(() => upcoming.slice(0, 3), [upcoming]);

  return (
    <div className="space-y-5">
      {/* Compact Hero */}
      <div className="card p-5 bg-gradient-to-br from-[#1b1015] via-[#12151b] to-[#12151b] border-[#3d1c27]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#e11d48] bg-[#e11d48]/10 border border-[#e11d48]/30 px-2.5 py-0.5 rounded-full mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#e11d48] animate-pulse" />
              SIMULATION TEMPS RÉEL 1:1
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              ODD<span className="text-[#e11d48]">SCORE</span> — Bookmaker Virtuel
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Paris virtuels 100% fictifs (€) • Cotes dynamiques • Chronomètre serveur autoritaire.
            </p>
          </div>
          <Link
            to="/live"
            className="px-4 py-2 rounded-lg bg-[#e11d48] hover:bg-[#f43f5e] text-white font-bold text-sm transition"
          >
            Direct ({live.length})
          </Link>
        </div>

        {/* Sports Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 mt-4 pt-3 border-t border-[#252b36]">
          {SPORT_FILTERS.map((sf) => (
            <button
              key={sf.key}
              onClick={() => setSportFilter(sf.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                sportFilter === sf.key
                  ? 'bg-[#e11d48] text-white'
                  : 'bg-[#171b23] text-zinc-300 hover:bg-[#222834] hover:text-white border border-[#252b36]'
              }`}
            >
              {sf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Events */}
      <section>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#e11d48]" />
            Événements en direct
            <span className="text-xs bg-[#e11d48]/15 text-[#e11d48] px-2 py-0.5 rounded-full">{filteredLive.length}</span>
          </h2>
          <Link to="/live" className="text-xs text-[#e11d48] hover:underline">Tout voir →</Link>
        </div>
        {loading ? (
          <div className="text-xs text-zinc-500">Chargement…</div>
        ) : filteredLive.length === 0 ? (
          <div className="card p-4 text-center text-xs text-zinc-500">
            Aucun match en direct pour ce filtre. Un administrateur peut démarrer un match depuis <Link to="/admin" className="text-[#e11d48] hover:underline">Admin</Link>.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {filteredLive.map((m) => <MatchCard key={m.id} m={m} />)}
          </div>
        )}
      </section>

      {/* Popular Competitions */}
      {competitions.length > 0 && (
        <section>
          <h2 className="font-bold text-base flex items-center gap-2 mb-2.5">
            <Trophy className="w-4 h-4 text-amber-400" />
            Compétitions populaires
          </h2>
          <div className="flex flex-wrap gap-2">
            {competitions.map((c) => (
              <span
                key={c.id}
                className="px-3 py-1.5 rounded-lg bg-[#12151b] border border-[#252b36] text-xs font-medium text-zinc-200"
              >
                {c.name} <span className="text-zinc-500 ml-1">{c.season}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Recommended */}
      {recommended.length > 0 && sportFilter === 'all' && (
        <section>
          <h2 className="font-bold text-base flex items-center gap-2 mb-2.5">
            <Sparkles className="w-4 h-4 text-sky-400" />
            Rencontres recommandées
          </h2>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {recommended.map((m) => <MatchCard key={m.id} m={m} />)}
          </div>
        </section>
      )}

      {/* Upcoming */}
      <section>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-zinc-400" />
            Matchs à venir ({filteredUpcoming.length})
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {filteredUpcoming.slice(0, 12).map((m) => <MatchCard key={m.id} m={m} />)}
        </div>
      </section>

      {/* Data Provenance */}
      {dataStatus && (
        <div className="card p-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
          <div className="flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-zinc-400" />
            <span>
              Source active : <strong className="text-zinc-300">Base locale statique</strong> ({dataStatus.counts.teams} équipes, {dataStatus.counts.players} joueurs, calendrier fictif).
            </span>
          </div>
          <span>API externes : non connectées</span>
        </div>
      )}
    </div>
  );
}
