import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Play, Activity, Users, Flame, BarChart3, Goal, Trophy } from 'lucide-react';
import { api, formatClock } from '../api.js';
import { socket } from '../socket.js';
import { useSlip } from '../context/SlipContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import MatchVisual from '../components/MatchVisual.jsx';
import OddsChart from '../components/OddsChart.jsx';

// "X paris placés en 5 minutes" badge (real count from the API).
function ActivityLine({ count }) {
  if (!count) return null;
  return (
    <div className="text-[11px] text-zinc-500">
      <strong className="text-[#d81f2a]">{count}</strong> pari{count > 1 ? 's' : ''} placé{count > 1 ? 's' : ''} en 5 minutes !
    </div>
  );
}

// Selection card: big label, name, yellow odds, activity line — like the
// "Buteur" blocks on the reference screenshot.
function PickCard({ market, sel, recent, disabled }) {
  const { items, toggle } = useSlip();
  const active = items.some((i) => i.selectionId === sel.id);
  const btnDisabled = disabled || sel.suspended || !sel.odds;
  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-3.5 flex flex-col gap-2 shadow-sm">
      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-800">
        <Flame className="w-4 h-4 text-[#d81f2a]" />
        {market.name.split(' (')[0]}
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-bold text-zinc-900 truncate">{sel.label}</span>
        <button
          onClick={() =>
            toggle({
              matchId: market.matchId,
              matchStatus: market.matchStatus,
              matchTitle: market.matchTitle,
              marketId: market.id,
              marketName: market.name,
              selectionId: sel.id,
              label: sel.label,
              odds: sel.odds,
            })
          }
          disabled={btnDisabled}
          className={`px-3.5 py-2 rounded-lg text-base font-black tabular-nums transition shrink-0 ${
            active ? 'bg-[#d81f2a] text-white' : 'bg-[#ffd200] hover:bg-[#ffe04d] text-[#161b26]'
          } ${btnDisabled ? 'opacity-40 cursor-not-allowed' : ''}`}
        >
          {sel.odds ? Number(sel.odds).toFixed(2) : '—'}
        </button>
      </div>
      <div className="pt-1.5 border-t border-zinc-100">
        <ActivityLine count={recent} />
        {!recent && <div className="text-[11px] text-zinc-400">Cote en direct</div>}
      </div>
    </div>
  );
}

export default function MatchPage() {
  const { id } = useParams();
  const matchId = Number(id);
  const [detail, setDetail] = useState(null);
  const [tab, setTab] = useState('top');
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

  const totalRecent = useMemo(() => {
    if (!detail?.recentBets) return 0;
    return Object.values(detail.recentBets).reduce((a, b) => a + b, 0);
  }, [detail]);

  if (loading) return <div className="card p-6 text-sm text-zinc-500">Chargement du match…</div>;
  if (!detail) return <div className="card p-8 text-center text-zinc-500">Match introuvable.</div>;

  const { match, home, away, markets, events, lineups, state, oddsHistory = [], recentBets = {} } = detail;
  const isFinished = match.status === 'finished';
  const matchTitle = `${home.short_name} vs ${away.short_name}`;
  const head = events.filter((e) => ['goal', 'penalty_scored', 'corner', 'yellow_card', 'red_card', 'penalty', 'save', 'shot_on_target'].includes(e.type));
  const goals = events.filter((e) => ['goal', 'penalty_scored'].includes(e.type));
  const scorerMarkets = markets.filter((mk) => mk.type === 'scorer');
  const otherMarkets = markets.filter((mk) => mk.type !== 'scorer');

  // "Le Top": a mix of headline picks from the main markets.
  const pickCards = [];
  const pushPicks = (mk, n) => {
    if (!mk) return;
    const sels = mk.selections.filter((s) => s.odds && !s.suspended).slice(0, n);
    for (const sel of sels) pickCards.push({ mk, sel });
  };
  pushPicks(otherMarkets.find((m) => ['1x2', 'moneyline', 'match_winner'].includes(m.type)), 3);
  pushPicks(otherMarkets.find((m) => m.type === 'double_chance'), 2);
  pushPicks(scorerMarkets[0] ? { ...scorerMarkets[0] } : null, 2);
  pushPicks(otherMarkets.find((m) => ['over_under', 'total'].includes(m.type)), 2);

  const mkProps = (mk) => ({ id: mk.id, name: mk.name, matchId: match.id, matchStatus: match.status, matchTitle });

  const tabCls = (k) =>
    `flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold border-b-2 transition whitespace-nowrap ${
      tab === k ? 'border-[#d81f2a] text-[#d81f2a]' : 'border-transparent text-zinc-500 hover:text-zinc-800'
    }`;

  return (
    <div className="space-y-4">
      {/* Immersive visual header */}
      <MatchVisual match={match} home={home} away={away} summary={state} events={events} />

      {/* Match meta bar */}
      <div className="card px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs text-zinc-500 font-semibold">{match.competition}</div>
          <div className="font-black text-zinc-900">{home.name} <span className="text-zinc-400">vs</span> {away.name}</div>
        </div>
        <div className="flex items-center gap-2">
          {match.status === 'scheduled' && user?.role === 'admin' && (
            <button
              onClick={startMatch}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#d81f2a] hover:bg-[#ee2f3a] text-white text-xs font-bold"
            >
              <Play className="w-3.5 h-3.5" />Démarrer le match (admin)
            </button>
          )}
          {match.status === 'live' && (
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#d81f2a]">
              <span className="w-2 h-2 rounded-full bg-[#d81f2a] live-dot" />
              EN DIRECT · {formatClock(match.clockSeconds, match.currentPeriod, match.sport)}
            </span>
          )}
          {isFinished && <span className="text-xs font-bold text-zinc-500">Terminé</span>}
        </div>
      </div>

      {/* Tabs (bookmaker style) */}
      <div className="card overflow-hidden">
        <div className="flex items-center overflow-x-auto thin-scroll border-b border-zinc-200 px-2">
          <button className={tabCls('top')} onClick={() => setTab('top')}>
            <Flame className="w-4 h-4" />Le Top
          </button>
          <button className={tabCls('markets')} onClick={() => setTab('markets')}>
            <Trophy className="w-4 h-4" />Tous les marchés ({markets.length})
          </button>
          <button className={tabCls('results')} onClick={() => setTab('results')}>
            <BarChart3 className="w-4 h-4" />Résultats
          </button>
          <button className={tabCls('scorers')} onClick={() => setTab('scorers')}>
            <Goal className="w-4 h-4" />Buteurs
          </button>
          <button className={tabCls('goals')} onClick={() => setTab('goals')}>
            <Activity className="w-4 h-4" />Buts
          </button>
          <button className={tabCls('lineups')} onClick={() => setTab('lineups')}>
            <Users className="w-4 h-4" />Compositions
          </button>
          <button className={tabCls('odds')} onClick={() => setTab('odds')}>
            <span className="text-xs">📈</span>Historique cotes
          </button>
        </div>

        {/* Le Top */}
        {tab === 'top' && (
          <div className="p-4 space-y-3">
            {totalRecent > 0 && (
              <div className="text-xs text-zinc-500">
                <strong className="text-[#d81f2a]">{totalRecent}</strong> pari{totalRecent > 1 ? 's' : ''} placé{totalRecent > 1 ? 's' : ''} sur ce match en 5 minutes
              </div>
            )}
            {pickCards.length === 0 ? (
              <div className="text-center text-sm text-zinc-500 py-6">
                {match.status === 'scheduled'
                  ? 'Les marchés s’ouvrent au coup d’envoi. Un administrateur peut démarrer le match.'
                  : 'Aucune sélection disponible pour le moment.'}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {pickCards.map(({ mk, sel }, i) => (
                  <PickCard
                    key={`${mk.id}-${sel.id}-${i}`}
                    market={mkProps(mk)}
                    sel={sel}
                    recent={recentBets[sel.id] || 0}
                    disabled={isFinished || mk.status !== 'open'}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tous les marchés */}
        {tab === 'markets' && (
          <div className="p-4 space-y-4">
            {markets.length === 0 ? (
              <div className="text-center text-sm text-zinc-500 py-6">
                Les marchés s’ouvrent automatiquement au coup d’envoi du match.
              </div>
            ) : (
              markets.map((mk) => (
                <div key={mk.id} className="border border-zinc-200 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-[#121a2b] text-white">
                    <h3 className="font-bold text-sm">{mk.name}</h3>
                    {mk.status !== 'open' && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">Suspendu</span>
                    )}
                  </div>
                  <div className="p-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {mk.selections.map((sel) => {
                      const active = items.some((i) => i.selectionId === sel.id);
                      const disabled = mk.status !== 'open' || sel.suspended || !sel.odds || isFinished;
                      return (
                        <button
                          key={sel.id}
                          disabled={disabled}
                          onClick={() =>
                            toggle({
                              matchId: match.id, matchStatus: match.status, matchTitle,
                              marketId: mk.id, marketName: mk.name, selectionId: sel.id,
                              label: sel.label, odds: sel.odds,
                            })
                          }
                          className={`odds-btn ${active ? 'active' : ''} ${disabled ? 'opacity-40 cursor-not-allowed' : ''} !min-w-0`}
                        >
                          <span className={`text-[11px] truncate max-w-full ${active ? 'text-white/80' : 'text-[#161b26]/70'}`}>{sel.label}</span>
                          <span className="text-sm font-black tabular-nums">{sel.odds ? Number(sel.odds).toFixed(2) : '—'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Résultats / stats */}
        {tab === 'results' && (
          <div className="p-4 space-y-3">
            {!state?.stats ? (
              <div className="text-center text-sm text-zinc-500 py-6">Les statistiques apparaîtront dès le coup d’envoi.</div>
            ) : (
              <>
                {state.possession && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{home.short_name} {Math.round(state.possession.home)}%</span>
                      <span className="text-zinc-400 uppercase">Possession</span>
                      <span>{Math.round(state.possession.away)}% {away.short_name}</span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden flex">
                      <div className="bg-[#d81f2a] h-full transition-all" style={{ width: `${state.possession.home}%` }} />
                      <div className="bg-[#121a2b] h-full transition-all" style={{ width: `${state.possession.away}%` }} />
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
                      <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden flex">
                        <div className="bg-[#d81f2a] h-full transition-all" style={{ width: `${(hv / tot) * 100}%` }} />
                        <div className="bg-[#121a2b] h-full transition-all" style={{ width: `${(av / tot) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}

        {/* Buteurs */}
        {tab === 'scorers' && (
          <div className="p-4">
            {scorerMarkets.length === 0 ? (
              <div className="text-center text-sm text-zinc-500 py-6">
                {match.sport === 'tennis' || match.sport === 'basketball'
                  ? 'Le marché buteur n’est pas proposé pour ce sport.'
                  : 'Marché buteur indisponible pour ce match.'}
              </div>
            ) : (
              scorerMarkets.map((mk) => (
                <div key={mk.id} className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {mk.selections.map((sel) => (
                    <PickCard
                      key={sel.id}
                      market={mkProps(mk)}
                      sel={sel}
                      recent={recentBets[sel.id] || 0}
                      disabled={isFinished || mk.status !== 'open'}
                    />
                  ))}
                </div>
              ))
            )}
          </div>
        )}

        {/* Buts / fil du match */}
        {tab === 'goals' && (
          <div className="p-4 space-y-2 max-h-[480px] overflow-y-auto thin-scroll">
            {head.length === 0 ? (
              <div className="text-center text-sm text-zinc-500 py-6">Aucun fait de jeu pour le moment.</div>
            ) : (
              head.slice().reverse().map((ev) => (
                <div key={ev.id} className="flex items-start gap-3 text-sm border-b border-zinc-100 pb-2">
                  <span className="text-xs font-mono text-[#d81f2a] min-w-[52px] font-bold">
                    {formatClock(ev.clockSeconds, ev.period, match.sport)}
                  </span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                    ev.type === 'goal' || ev.type === 'penalty_scored' ? 'bg-[#fde8ea] text-[#d81f2a]'
                    : ev.type.includes('card') ? 'bg-amber-100 text-amber-700'
                    : 'bg-zinc-100 text-zinc-500'
                  }`}>
                    {ev.type === 'goal' ? 'BUT' : ev.type === 'penalty_scored' ? 'PENALTY' : ev.type.replace(/_/g, ' ').toUpperCase()}
                  </span>
                  <span className="font-semibold text-zinc-800">{ev.data?.text || ev.type}</span>
                </div>
              ))
            )}
            {goals.length > 0 && (
              <div className="text-xs text-zinc-500 pt-2 text-center">
                {goals.filter((g) => g.teamId === home.id).length} but(s) {home.short_name} — {goals.filter((g) => g.teamId === away.id).length} but(s) {away.short_name}
              </div>
            )}
          </div>
        )}

        {/* Compositions */}
        {tab === 'lineups' && (
          <div className="p-4 grid sm:grid-cols-2 gap-4">
            {[
              { team: home, players: lineups.home },
              { team: away, players: lineups.away },
            ].map(({ team, players }) => (
              <div key={team.id} className="border border-zinc-200 rounded-xl p-4">
                <h3 className="font-bold mb-3 flex items-center gap-2">
                  <span>{team.logo}</span> {team.name}
                </h3>
                <div className="space-y-1.5">
                  {players.length === 0 ? (
                    <div className="text-xs text-zinc-500">Composition générée au démarrage.</div>
                  ) : (
                    players.map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-sm bg-zinc-50 px-3 py-1.5 rounded">
                        <span>{p.name} <span className="text-xs text-zinc-500">({p.position})</span></span>
                        <span className="text-xs font-bold text-[#d81f2a]">{p.rating}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Historique cotes */}
        {tab === 'odds' && (
          <div className="p-4 overflow-x-auto">
            {oddsHistory.length === 0 ? (
              <div className="text-center text-sm text-zinc-500 py-6">Aucun changement de cote enregistré pour le moment.</div>
            ) : (
              <>
                <OddsChart history={oddsHistory} />
                <table className="w-full text-xs">
                  <thead className="text-zinc-500 border-b border-zinc-200">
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
                      <tr key={h.id} className="border-b border-zinc-100">
                        <td className="py-1.5 pr-3 text-zinc-500 font-mono">{new Date(h.at).toLocaleTimeString('fr-FR')}</td>
                        <td className="py-1.5 pr-3 text-zinc-600">{h.marketName}</td>
                        <td className="py-1.5 pr-3 font-semibold text-zinc-900">{h.label}</td>
                        <td className="py-1.5 pr-3 text-right text-zinc-500">{(Number(h.probability) * 100).toFixed(1)}%</td>
                        <td className="py-1.5 text-right font-black text-[#d81f2a]">{Number(h.odds).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
