import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Play, Activity, Users } from 'lucide-react';
import { api, formatClock } from '../api.js';
import { socket } from '../socket.js';
import { useSlip } from '../context/SlipContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import TeamLogo from '../components/TeamLogo.jsx';
import OddsChart from '../components/OddsChart.jsx';

export default function MatchPage() {
  const { id } = useParams();
  const matchId = Number(id);
  const [detail, setDetail] = useState(null);
  const [tab, setTab] = useState('markets');
  const [loading, setLoading] = useState(true);
  const { items, toggle } = useSlip();
  const { user } = useAuth();

  const load = () => api(`/matches/${matchId}`).then(setDetail).finally(() => setLoading(false));

  useEffect(() => {
    setLoading(true);
    load();
    socket.emit('subscribe_match', matchId);
    const onUpdate = (data) => {
      if (data?.match?.id === matchId) setDetail(data);
    };
    socket.on('match_update', onUpdate);
    return () => {
      socket.emit('unsubscribe_match', matchId);
      socket.off('match_update', onUpdate);
    };
  }, [matchId]);

  const startMatch = async () => {
    await api(`/matches/${matchId}/start`, { method: 'POST' });
    load();
  };

  if (loading) return <div className="text-sm text-zinc-500">Chargement du match…</div>;
  if (!detail) return <div className="card p-8 text-center text-zinc-500">Match introuvable.</div>;

  const { match, home, away, markets, events, lineups, state, oddsHistory = [] } = detail;
  const isLive = match.status === 'live';
  const matchTitle = `${home.short_name} vs ${away.short_name}`;

  return (
    <div className="space-y-4">
      {/* Scoreboard */}
      <div className="card p-6 bg-gradient-to-b from-[#171b23] to-[#12151b]">
        <div className="flex items-center justify-between text-xs text-zinc-400 mb-4">
          <span>{match.competition || match.sportName}</span>
          {isLive ? (
            <span className="flex items-center gap-1.5 text-[#e11d48] font-bold">
              <span className="w-2 h-2 rounded-full bg-[#e11d48] animate-pulse" />
              EN DIRECT • {formatClock(match.clockSeconds, match.currentPeriod, match.sport)}
            </span>
          ) : (
            <span className="capitalize">{match.status === 'finished' ? 'Terminé' : 'Programmé'}</span>
          )}
        </div>

        <div className="grid grid-cols-3 items-center text-center">
          <div className="flex flex-col items-center gap-2">
            <TeamLogo team={home} size="lg" sport={match.sport} />
            <div className="font-bold text-sm sm:text-base">{home.name}</div>
          </div>
          <div className="text-4xl sm:text-5xl font-black tracking-tight">
            {isLive || match.status === 'finished' ? (
              <span>{match.homeScore} <span className="text-zinc-600">-</span> {match.awayScore}</span>
            ) : (
              <span className="text-zinc-600 text-2xl">VS</span>
            )}
          </div>
          <div className="flex flex-col items-center gap-2">
            <TeamLogo team={away} size="lg" sport={match.sport} />
            <div className="font-bold text-sm sm:text-base">{away.name}</div>
          </div>
        </div>

        {match.status === 'scheduled' && user?.role === 'admin' && (
          <div className="mt-4 text-center">
            <button
              onClick={startMatch}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e11d48] hover:bg-[#f43f5e] text-white text-sm font-bold"
            >
              <Play className="w-4 h-4" />Démarrer le match (admin)
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#252b36] pb-2">
        {[
          { k: 'markets', label: `Marchés (${markets.length})` },
          { k: 'stats', label: 'Statistiques' },
          { k: 'events', label: `Fil du match (${events.length})`, icon: Activity },
          { k: 'odds', label: `Historique cotes (${oddsHistory.length})` },
          { k: 'lineups', label: 'Compositions', icon: Users },
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
              tab === t.k ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:bg-[#1c212b] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'markets' && (
        <div className="space-y-3">
          {markets.length === 0 ? (
            <div className="card p-8 text-center text-sm text-zinc-500">
              Les marchés s’ouvrent automatiquement au coup d’envoi du match.
            </div>
          ) : (
            markets.map((mk) => (
              <div key={mk.id} className="card p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sm">{mk.name}</h3>
                  {mk.status !== 'open' && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-amber-950 text-amber-400 border border-amber-700/40">
                      Suspendu
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {mk.selections.map((sel) => {
                    const active = items.some((i) => i.selectionId === sel.id);
                    const disabled = mk.status !== 'open' || sel.suspended || !sel.odds || match.status === 'finished';
                    return (
                      <button
                        key={sel.id}
                        disabled={disabled}
                        onClick={() =>
                          toggle({
                            matchId: match.id,
                            matchStatus: match.status,
                            matchTitle,
                            marketId: mk.id,
                            marketName: mk.name,
                            selectionId: sel.id,
                            label: sel.label,
                            odds: sel.odds,
                          })
                        }
                        className={`odds-btn ${active ? 'active' : ''} ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                      >
                        <span className="text-[11px] text-zinc-400 group-hover:text-white truncate max-w-full">{sel.label}</span>
                        <span className="text-sm font-black mt-0.5">{sel.odds ? Number(sel.odds).toFixed(2) : '-'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'stats' && (
        <div className="card p-5 space-y-3">
          {!state?.stats ? (
            <div className="text-center text-sm text-zinc-500 py-6">Les statistiques apparaîtront dès le coup d’envoi.</div>
          ) : (
            <>
              {state.possession && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>{Math.round(state.possession.home)}%</span>
                    <span className="text-zinc-400 uppercase">Possession</span>
                    <span>{Math.round(state.possession.away)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#1c212b] overflow-hidden flex">
                    <div className="bg-[#e11d48] h-full transition-all" style={{ width: `${state.possession.home}%` }} />
                    <div className="bg-sky-500 h-full transition-all" style={{ width: `${state.possession.away}%` }} />
                  </div>
                </div>
              )}
              {Object.keys(state.stats.home || {}).map((key) => {
                const hv = Number(state.stats.home[key] || 0);
                const av = Number(state.stats.away[key] || 0);
                const tot = hv + av || 1;
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{hv}</span>
                      <span className="text-zinc-400 uppercase">{key}</span>
                      <span>{av}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#1c212b] overflow-hidden flex">
                      <div className="bg-[#e11d48] h-full transition-all" style={{ width: `${(hv / tot) * 100}%` }} />
                      <div className="bg-sky-500 h-full transition-all" style={{ width: `${(av / tot) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {tab === 'events' && (
        <div className="card p-4 space-y-2 max-h-[500px] overflow-y-auto">
          {events.length === 0 ? (
            <div className="text-center text-sm text-zinc-500 py-6">Aucun événement pour le moment.</div>
          ) : (
            events.slice().reverse().map((ev) => (
              <div key={ev.id} className="flex items-start gap-3 text-sm border-b border-[#252b36]/60 pb-2">
                <span className="text-xs font-mono text-[#e11d48] min-w-[48px]">
                  {formatClock(ev.clockSeconds, ev.period, match.sport)}
                </span>
                <div>
                  <span className="font-semibold text-zinc-200">{ev.data?.text || ev.type}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'odds' && (
        <div className="card p-4 overflow-x-auto">
          {oddsHistory.length === 0 ? (
            <div className="text-center text-sm text-zinc-500 py-6">Aucun changement de cote enregistré pour le moment.</div>
          ) : (
            <>
              <OddsChart history={oddsHistory} />
              <table className="w-full text-xs">
              <thead className="text-zinc-400 border-b border-[#252b36]">
                <tr>
                  <th className="text-left py-2 pr-3">Heure</th>
                  <th className="text-left py-2 pr-3">Marché</th>
                  <th className="text-left py-2 pr-3">Sélection</th>
                  <th className="text-right py-2 pr-3">Prob.</th>
                  <th className="text-right py-2">Cote</th>
                </tr>
              </thead>
              <tbody>
                {oddsHistory.map((h) => (
                  <tr key={h.id} className="border-b border-[#252b36]/50">
                    <td className="py-1.5 pr-3 text-zinc-400 font-mono">{new Date(h.at).toLocaleTimeString('fr-FR')}</td>
                    <td className="py-1.5 pr-3 text-zinc-300">{h.marketName}</td>
                    <td className="py-1.5 pr-3 font-semibold">{h.label}</td>
                    <td className="py-1.5 pr-3 text-right text-zinc-400">{(Number(h.probability) * 100).toFixed(1)}%</td>
                    <td className="py-1.5 text-right font-black text-[#e11d48]">{Number(h.odds).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </>
          )}
        </div>
      )}

      {tab === 'lineups' && (
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { team: home, players: lineups.home, stats: state?.stats?.home },
            { team: away, players: lineups.away, stats: state?.stats?.away },
          ].map(({ team, players }) => (
            <div key={team.id} className="card p-4">
              <h3 className="font-bold mb-3 flex items-center gap-2">
                <span>{team.logo}</span> {team.name}
              </h3>
              <div className="space-y-1.5">
                {players.length === 0 ? (
                  <div className="text-xs text-zinc-500">Composition générée au démarrage.</div>
                ) : (
                  players.map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-sm bg-[#171b23] px-3 py-1.5 rounded">
                      <span>{p.name} <span className="text-xs text-zinc-500">({p.position})</span></span>
                      <span className="text-xs font-bold text-[#e11d48]">{p.rating}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
