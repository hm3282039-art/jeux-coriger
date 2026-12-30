import { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import { api } from '../api.js';
import { socket } from '../socket.js';
import MatchCard from '../components/MatchCard.jsx';

const FILTERS = [
  { key: 'all', label: 'Tout' },
  { key: 'football', label: '⚽ Football' },
  { key: 'basketball', label: '🏀 Basketball' },
  { key: 'nhl', label: '🏒 Hockey' },
  { key: 'tennis', label: '🎾 Tennis' },
];

export default function LivePage() {
  const [live, setLive] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/matches/live').then(setLive).finally(() => setLoading(false));
    socket.emit('subscribe_live');
    const onLive = (data) => setLive(data);
    socket.on('live_update', onLive);
    return () => {
      socket.emit('unsubscribe_live');
      socket.off('live_update', onLive);
    };
  }, []);

  const shown = filter === 'all' ? live : live.filter((m) => m.sport === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="w-6 h-6 text-[#d81f2a]" />
          <h1 className="text-2xl font-black text-zinc-900">En direct</h1>
          <span className="bg-[#d81f2a] text-white text-xs font-bold px-2.5 py-0.5 rounded-full">{live.length}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                filter === f.key ? 'bg-[#121a2b] text-white' : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card p-6 text-sm text-zinc-500">Chargement…</div>
      ) : shown.length === 0 ? (
        <div className="card p-10 text-center text-zinc-500 text-sm">
          Aucun match en cours. Lancez-en un depuis l’espace Admin pour voir la simulation 1:1 en temps réel.
        </div>
      ) : (
        <div className="space-y-2">
          {shown.map((m) => <MatchCard key={m.id} m={m} />)}
        </div>
      )}
    </div>
  );
}
