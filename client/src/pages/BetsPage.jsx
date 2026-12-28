import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { api, formatEUR } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const STATUS_BADGE = {
  pending: 'bg-amber-950/60 text-amber-400 border-amber-700/40',
  won: 'bg-emerald-950/60 text-emerald-400 border-emerald-700/40',
  lost: 'bg-rose-950/60 text-rose-400 border-rose-700/40',
  cashed_out: 'bg-sky-950/60 text-sky-400 border-sky-700/40',
  cancelled: 'bg-zinc-800 text-zinc-400 border-zinc-700',
};
const STATUS_LABEL = {
  pending: 'En cours',
  won: 'Gagné',
  lost: 'Perdu',
  cashed_out: 'Cashout',
  cancelled: 'Annulé',
};
const FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'pending', label: 'En cours' },
  { key: 'won', label: 'Gagnés' },
  { key: 'lost', label: 'Perdus' },
  { key: 'cashed_out', label: 'Cashout' },
];

export default function BetsPage() {
  const { user, setBalanceCents } = useAuth();
  const [bets, setBets] = useState([]);
  const [filter, setFilter] = useState('all');
  const [previews, setPreviews] = useState({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) { setLoading(false); return; }
    const data = await api('/bets');
    setBets(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const filtered = useMemo(
    () => (filter === 'all' ? bets : bets.filter((b) => b.status === filter)),
    [bets, filter]
  );

  const checkCashout = async (betId) => {
    const p = await api(`/bets/${betId}/cashout-preview`);
    setPreviews((prev) => ({ ...prev, [betId]: p }));
  };

  const doCashout = async (betId) => {
    const res = await api(`/bets/${betId}/cashout`, { method: 'POST' });
    setBalanceCents(res.balanceCents);
    load();
  };

  const exportCSV = () => {
    const rows = [
      ['ID', 'Type', 'Statut', 'Mise (EUR)', 'Cote', 'Gain potentiel (EUR)', 'Date'].join(';'),
      ...filtered.map((b) => [
        b.id,
        b.type,
        b.status,
        (b.stake_cents / 100).toFixed(2),
        Number(b.total_odds).toFixed(2),
        (b.potential_win_cents / 100).toFixed(2),
        b.created_at,
      ].join(';')),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oddscore-paris.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <div className="card p-8 text-center">
        <p className="text-zinc-400 text-sm mb-3">Connectez-vous pour consulter votre historique de paris.</p>
        <Link to="/login" className="inline-block px-4 py-2 rounded-lg bg-[#e11d48] text-white font-bold text-sm">Connexion</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Mes paris</h1>
        {filtered.length > 0 && (
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-[#171b23] border border-[#252b36] hover:border-[#e11d48] text-zinc-200 font-semibold"
          >
            <Download className="w-3.5 h-3.5" />Exporter CSV
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              filter === f.key
                ? 'bg-[#e11d48] text-white'
                : 'bg-[#171b23] text-zinc-400 hover:bg-[#222834] hover:text-white border border-[#252b36]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-sm text-zinc-500">Chargement…</div>
      ) : filtered.length === 0 ? (
        <div className="card p-8 text-center text-sm text-zinc-500">Aucun pari pour ce filtre.</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const prev = previews[b.id];
            return (
              <div key={b.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[#252b36]">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">Ticket #{b.id}</span>
                    <span className="text-xs text-zinc-500 uppercase">{b.type}</span>
                    <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_BADGE[b.status] || STATUS_BADGE.cancelled}`}>
                      {STATUS_LABEL[b.status] || b.status}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400">
                    {new Date(b.created_at).toLocaleString('fr-FR')}
                  </div>
                </div>

                <div className="space-y-1.5 mb-3">
                  {b.selections?.map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-sm bg-[#171b23] px-3 py-1.5 rounded">
                      <span>{s.label}</span>
                      <span className="font-bold text-[#e11d48]">@{Number(s.odds_at_bet).toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex gap-4">
                    <span>Mise : <strong>{formatEUR(b.stake_cents)}</strong></span>
                    <span>Cote : <strong>{Number(b.total_odds).toFixed(2)}</strong></span>
                    <span>Gain pot. : <strong className="text-[#22c55e]">{formatEUR(b.potential_win_cents)}</strong></span>
                  </div>
                  {b.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      {!prev && (
                        <button onClick={() => checkCashout(b.id)} className="text-xs px-3 py-1.5 rounded-lg bg-[#1c212b] hover:bg-[#252b36] font-semibold">
                          Calculer Cashout
                        </button>
                      )}
                      {prev?.available && (
                        <button onClick={() => doCashout(b.id)} className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
                          Cashout {formatEUR(prev.valueCents)}
                        </button>
                      )}
                      {prev && !prev.available && (
                        <span className="text-xs text-zinc-500">Cashout indisponible</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
