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
    api('/profile/me').then(setData);
    api('/profile/transactions').then(setTxs);
  }, [user]);

  if (!user) {
    return (
      <div className="card p-8 text-center">
        <Link to="/login" className="px-4 py-2 rounded-lg bg-[#e11d48] text-white font-bold text-sm">Connexion</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Profil — {user.username}</h1>
      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="card p-4">
            <div className="text-xs text-zinc-400">Solde virtuel</div>
            <div className="text-xl font-black text-[#22c55e] mt-1">{formatEUR(data.balanceCents)}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-400">Paris placés</div>
            <div className="text-xl font-black mt-1">{data.stats.total}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-400">Gagnés / Perdus</div>
            <div className="text-xl font-black mt-1">
              <span className="text-[#22c55e]">{data.stats.won}</span> / <span className="text-[#ef4444]">{data.stats.lost}</span>
            </div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-400">Profit net</div>
            <div className={`text-xl font-black mt-1 ${data.stats.profitCents >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
              {formatEUR(data.stats.profitCents)}
            </div>
          </div>
        </div>
      )}

      {data?.bySport?.length > 0 && (
        <div className="card p-4">
          <h2 className="font-bold mb-3">Performance par sport</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {data.bySport.map((s) => (
              <div key={s.sport} className="bg-[#171b23] border border-[#252b36] rounded-lg p-3">
                <div className="text-xs text-zinc-400">{s.sportName}</div>
                <div className="text-lg font-black mt-0.5">{s.won} / {s.total}</div>
                <div className="text-[11px] text-zinc-500">
                  {s.total ? `${Math.round((s.won / s.total) * 100)}% réussite` : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card p-4">
        <h2 className="font-bold mb-3">Dernières transactions</h2>
        <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
          {txs.length === 0 ? (
            <div className="text-xs text-zinc-500 py-4 text-center">Aucune transaction.</div>
          ) : (
            txs.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-sm bg-[#171b23] px-3 py-2 rounded">
                <div>
                  <span className="font-medium">{t.note || t.type}</span>
                  <span className="text-xs text-zinc-500 ml-2">{new Date(t.created_at).toLocaleString('fr-FR')}</span>
                </div>
                <span className={`font-bold ${t.amount_cents >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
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
