import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatEUR } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfilePage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [txs, setTxs] = useState([]);

  useEffect(() => {
    if (!user) return;
    api('/profile/me').then(setData).catch(() => {});
    api('/profile/transactions').then(setTxs).catch(() => setTxs([]));
  }, [user]);

  if (!user) {
    return (
      <div className="card p-8 text-center">
        <Link to="/login" className="btn-red px-4 py-2 text-sm">Connexion</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black text-zinc-900">Profil — {user.username}</h1>
      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="card p-4">
            <div className="text-xs text-zinc-500">Solde virtuel</div>
            <div className="text-xl font-black text-emerald-600 mt-1">{formatEUR(data.balanceCents)}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-500">Paris placés</div>
            <div className="text-xl font-black mt-1 text-zinc-900">{data.stats.total}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-500">Gagnés / Perdus</div>
            <div className="text-xl font-black mt-1">
              <span className="text-emerald-600">{data.stats.won}</span> / <span className="text-rose-600">{data.stats.lost}</span>
            </div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-500">Profit net</div>
            <div className={`text-xl font-black mt-1 ${data.stats.profitCents >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {formatEUR(data.stats.profitCents)}
            </div>
          </div>
        </div>
      )}

      {data?.bySport?.length > 0 && (
        <div className="card p-4">
          <h2 className="font-bold mb-3 text-zinc-900">Performance par sport</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {data.bySport.map((s) => (
              <div key={s.sport} className="bg-zinc-50 border border-zinc-200 rounded-lg p-3">
                <div className="text-xs text-zinc-500">{s.sportName}</div>
                <div className="text-lg font-black mt-0.5 text-zinc-900">{s.won} / {s.total}</div>
                <div className="text-[11px] text-zinc-400">
                  {s.total ? `${Math.round((s.won / s.total) * 100)}% réussite` : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card p-4">
        <h2 className="font-bold mb-3 text-zinc-900">Dernières transactions</h2>
        <div className="space-y-1.5 max-h-[400px] overflow-y-auto thin-scroll">
          {txs.length === 0 ? (
            <div className="text-xs text-zinc-400 py-4 text-center">Aucune transaction.</div>
          ) : (
            txs.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-sm bg-zinc-50 px-3 py-2 rounded border border-zinc-100">
                <div>
                  <span className="font-medium text-zinc-800">{t.note || t.type}</span>
                  <span className="text-xs text-zinc-400 ml-2">{new Date(t.created_at).toLocaleString('fr-FR')}</span>
                </div>
                <span className={`font-bold tabular-nums ${t.amount_cents >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {t.amount_cents >= 0 ? '+' : ''}{formatEUR(t.amount_cents)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
