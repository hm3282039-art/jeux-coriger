import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, formatClock } from '../api.js';
import TeamLogo from '../components/TeamLogo.jsx';

const SPORT_LABELS = {
  football: '⚽ Football',
  basketball: '🏀 Basketball (NBA)',
  nhl: '🏒 Hockey sur glace (NHL)',
  tennis: '🎾 Tennis',
};

export default function SportPage() {
  const { sport } = useParams();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api(`/matches/by-sport/${sport}`)
      .then(setMatches)
      .finally(() => setLoading(false));
  }, [sport]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">{SPORT_LABELS[sport] || sport}</h1>
      {loading ? (
        <div className="text-sm text-zinc-500">Chargement…</div>
      ) : matches.length === 0 ? (
        <div className="card p-8 text-center text-zinc-500 text-sm">Aucun match disponible.</div>
      ) : (
        <div className="space-y-2">
          {matches.map((m) => (
            <Link
              key={m.id}
              to={`/match/${m.id}`}
              className="card p-4 flex items-center justify-between hover:border-[#e11d48]/70 transition"
            >
              <div className="flex items-center gap-3">
                {m.status === 'live' ? (
                  <span className="text-xs font-bold text-[#e11d48] flex items-center gap-1 min-w-[78px]">
                    <span className="w-2 h-2 rounded-full bg-[#e11d48] animate-pulse" />
                    {formatClock(m.clock_seconds, m.current_period, sport)}
                  </span>
                ) : (
                  <span className="text-xs text-zinc-500 min-w-[78px]">
                    {m.status === 'finished' ? 'Terminé' : new Date(m.scheduled_at).toLocaleDateString('fr-FR')}
                  </span>
                )}
                <div className="font-semibold text-sm flex items-center gap-2">
                  <TeamLogo team={{ short: m.home_short }} size="sm" sport={sport} />
                  <span>{m.home_short}</span>
                  <span className="text-zinc-500">vs</span>
                  <TeamLogo team={{ short: m.away_short }} size="sm" sport={sport} />
                  <span>{m.away_short}</span>
                </div>
              </div>
              <div className="font-black text-base">
                {m.status === 'live' || m.status === 'finished' ? `${m.home_score} - ${m.away_score}` : '- : -'}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
