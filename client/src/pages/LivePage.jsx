import { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import { api } from '../api.js';
import { socket } from '../socket.js';
import MatchCard from '../components/MatchCard.jsx';

export default function LivePage() {
  const [live, setLive] = useState([]);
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

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Flame className="w-6 h-6 text-[#e11d48]" />
        <h1 className="text-2xl font-black">En direct</h1>
        <span className="bg-[#e11d48]/15 text-[#e11d48] text-xs font-bold px-2.5 py-0.5 rounded-full">{live.length}</span>
      </div>
      {loading ? (
        <div className="text-sm text-zinc-500">Chargement…</div>
      ) : live.length === 0 ? (
        <div className="card p-10 text-center text-zinc-500 text-sm">
          Aucun match en cours. Lancez-en un depuis l’espace Admin pour voir la simulation 1:1 en temps réel.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {live.map((m) => <MatchCard key={m.id} m={m} />)}
        </div>
      )}
    </div>
  );
}
