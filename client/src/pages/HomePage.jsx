import { useEffect, useState } from 'react';
import { Flame, Calendar, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { socket } from '../socket.js';
import MatchCard from '../components/MatchCard.jsx';

export default function HomePage() {
  const [live, setLive] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api('/matches/live'), api('/matches/upcoming?limit=12')])
      .then(([l, u]) => { setLive(l); setUpcoming(u); })
      .finally(() => setLoading(false));

    socket.emit('subscribe_live');
    const onLive = (data) => setLive(data);
    socket.on('live_update', onLive);
    return () => {
      socket.emit('unsubscribe_live');
      socket.off('live_update', onLive);
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="card p-6 bg-gradient-to-br from-[#1b1015] via-[#12151b] to-[#12151b] border-[#3d1c27]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#e11d48] bg-[#e11d48]/10 border border-[#e11d48]/30 px-2.5 py-1 rounded-full mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#e11d48] animate-pulse" />
              SIMULATION TEMPS RÉEL 1:1
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              ODD<span className="text-[#e11d48]">SCORE</span> — Bookmaker Virtuel
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-xl">
              Clubs, joueurs et compétitions réels avec calendriers fictifs, cotes dynamiques et solde virtuel de 10 000,00 €.
            </p>
          </div>
          <Link
            to="/live"
            className="px-5 py-2.5 rounded-lg bg-[#e11d48] hover:bg-[#f43f5e] text-white font-bold text-sm transition"
          >
            Voir le Direct ({live.length})
          </Link>
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
          Monnaie 100% fictive. Aucune API sportive externe connectée — données statiques de démonstration.
        </div>
      </div>

      {/* Live */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#e11d48]" />
            Matchs en direct
          </h2>
          <Link to="/live" className="text-xs text-[#e11d48] hover:underline">Tout voir →</Link>
        </div>
        {loading ? (
          <div className="text-sm text-zinc-500">Chargement…</div>
        ) : live.length === 0 ? (
          <div className="card p-6 text-center text-sm text-zinc-500">
            Aucun match en direct pour le moment. Un administrateur peut lancer un match depuis le panneau Admin.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {live.map((m) => <MatchCard key={m.id} m={m} />)}
          </div>
        )}
      </section>

      {/* Upcoming */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Calendar className="w-5 h-5 text-zinc-400" />
            À venir
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {upcoming.map((m) => <MatchCard key={m.id} m={m} />)}
        </div>
      </section>
    </div>
  );
}
