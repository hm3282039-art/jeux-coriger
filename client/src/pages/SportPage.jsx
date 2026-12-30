import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { api } from '../api.js';
import { socket } from '../socket.js';
import MatchCard from '../components/MatchCard.jsx';

const SPORT_LABELS = {
  football: { label: 'Football', emoji: '⚽' },
  basketball: { label: 'Basketball', emoji: '🏀' },
  nhl: { label: 'Hockey sur glace', emoji: '🏒' },
  tennis: { label: 'Tennis', emoji: '🎾' },
};

export default function SportPage() {
  const { sport } = useParams();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const load = () => api(`/matches/by-sport/${sport}?limit=80`).then(setMatches).catch(() => setMatches([]));
    load();
    socket.emit('subscribe_live');
    const refresh = () => load();
    socket.on('live_update', refresh);
    return () => socket.off('live_update', refresh);
  }, [sport]);

  const meta = SPORT_LABELS[sport] || { label: sport, emoji: '🏅' };

  const grouped = useMemo(() => {
    const map = new Map();
    for (const m of matches || []) {
      const key = m.competition || m.sportName || 'Autres';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(m);
    }
    return [...map.entries()];
  }, [matches]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black flex items-center gap-2 text-zinc-900">
        <span>{meta.emoji}</span>
        {meta.label}
        <span className="text-sm font-bold text-zinc-400">({(matches || []).length})</span>
      </h1>
      {loading ? (
        <div className="card p-6 text-sm text-zinc-500">Chargement…</div>
      ) : grouped.length === 0 ? (
        <div className="card p-8 text-center text-zinc-500 text-sm">Aucun match disponible.</div>
      ) : (
        grouped.map(([compName, list]) => (
          <section key={compName} className="card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#121a2b] text-white">
              <h2 className="font-black text-sm flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#ffd200]" />
                {compName}
              </h2>
              <span className="text-[11px] text-white/50">{list.length} matchs</span>
            </div>
            <div className="divide-y divide-zinc-100">
              {list.map((m) => <MatchCard key={m.id} m={m} />)}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
