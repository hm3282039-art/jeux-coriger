import { useEffect, useState } from 'react';
import { Shield, Play, Pause, RefreshCw, Database } from 'lucide-react';
import { api, formatEUR } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [audit, setAudit] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const [s, u, a, m] = await Promise.all([
      api('/admin/stats'),
      api('/admin/users'),
      api('/admin/audit?limit=30'),
      api('/matches/upcoming?limit=12'),
    ]);
    setStats(s);
    setUsers(u);
    setAudit(a);
    setUpcoming(m);
  };

  useEffect(() => {
    if (user?.role === 'admin') load();
  }, [user]);

  if (user?.role !== 'admin') {
    return <div className="card p-8 text-center text-zinc-500 text-sm">Accès réservé aux administrateurs.</div>;
  }

  const run = async (fn, label) => {
    setMsg(null);
    await fn();
    setMsg(`Action exécutée : ${label}`);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black flex items-center gap-2 text-zinc-900">
          <Shield className="w-6 h-6 text-[#d81f2a]" />
          Administration ODDSCORE
        </h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => run(() => api('/admin/simulation/pause', { method: 'POST' }), 'Simulation en pause')}
            className="btn-ghost text-xs px-3 py-2"
          >
            <Pause className="w-3.5 h-3.5" />Pause sim
          </button>
          <button
            onClick={() => run(() => api('/admin/simulation/resume', { method: 'POST' }), 'Simulation reprise')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            <Play className="w-3.5 h-3.5" />Reprendre sim
          </button>
          <button
            onClick={() => run(() => api('/admin/generate-calendar', { method: 'POST' }), 'Calendrier généré avec cotes d’ouverture')}
            className="btn-red text-xs px-3 py-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />Générer calendrier
          </button>
        </div>
      </div>

      {msg && (
        <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-md p-2.5">{msg}</div>
      )}

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="card p-4">
            <div className="text-xs text-zinc-500">Utilisateurs</div>
            <div className="text-2xl font-black mt-1 text-zinc-900">{stats.users}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-500">Total paris</div>
            <div className="text-2xl font-black mt-1 text-zinc-900">{stats.bets.c}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-500">Volume misé</div>
            <div className="text-xl font-black mt-1 text-zinc-900">{formatEUR(stats.bets.staked)}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-zinc-500">Masse monétaire</div>
            <div className="text-xl font-black text-emerald-600 mt-1">{formatEUR(stats.totalBalanceCents)}</div>
          </div>
        </div>
      )}

      {/* Quick start matches */}
      <div className="card p-4">
        <h2 className="font-bold mb-3 text-zinc-900">Démarrer un match programmé</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {upcoming.map((m) => (
            <div key={m.id} className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 flex items-center justify-between gap-2">
              <div className="text-xs">
                <div className="text-zinc-400 uppercase">{m.sport}</div>
                <div className="font-semibold text-zinc-900">{m.home.short} vs {m.away.short}</div>
              </div>
              <button
                onClick={() => run(() => api(`/matches/${m.id}/start`, { method: 'POST' }), `Match #${m.id} démarré`)}
                className="btn-red px-2.5 py-1.5 text-xs"
              >
                Lancer
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Users */}
      <div className="card p-4">
        <h2 className="font-bold mb-3 text-zinc-900">Utilisateurs & crédits virtuels</h2>
        <div className="space-y-1.5">
          {users.map((u) => (
            <div key={u.id} className="flex items-center justify-between text-sm bg-zinc-50 border border-zinc-100 px-3 py-2 rounded">
              <div>
                <span className="font-semibold text-zinc-900">{u.username}</span>
                <span className="text-xs text-zinc-400 ml-2">({u.role})</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-emerald-600">{formatEUR(u.balance_cents)}</span>
                <button
                  onClick={() =>
                    run(
                      () => api(`/admin/users/${u.id}/credit`, { method: 'POST', body: JSON.stringify({ amountCents: 100000 }) }),
                      `+1 000 € crédité à ${u.username}`
                    )
                  }
                  className="text-xs px-2.5 py-1 rounded bg-zinc-200 hover:bg-zinc-300 font-semibold text-zinc-700"
                >
                  +1 000€
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Maintenance */}
      <div className="card p-4">
        <h2 className="font-bold mb-3 text-zinc-900 flex items-center gap-2">
          <Database className="w-4 h-4 text-zinc-500" />
          Maintenance
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => run(() => api('/admin/backup', { method: 'POST' }), 'Sauvegarde SQLite effectuée')}
            className="btn-ghost text-xs px-3 py-2"
          >
            Sauvegarder la base
          </button>
          <button
            onClick={() => run(() => api('/admin/prune-odds-history', { method: 'POST', body: JSON.stringify({ keep: 5000 }) }), 'Historique des cotes purgé')}
            className="btn-ghost text-xs px-3 py-2"
          >
            Purger l’historique des cotes
          </button>
        </div>
      </div>

      {/* Audit */}
      <div className="card p-4">
        <h2 className="font-bold mb-3 text-zinc-900">Journal d’audit</h2>
        <div className="space-y-1 max-h-[260px] overflow-y-auto text-xs font-mono thin-scroll">
          {audit.map((a) => (
            <div key={a.id} className="bg-zinc-50 px-3 py-1.5 rounded flex justify-between gap-2">
              <span className="text-[#d81f2a] font-bold">{a.action}</span>
              <span className="text-zinc-500">{a.entity || '-'} {a.entity_id || ''}</span>
              <span className="text-zinc-400">{new Date(a.created_at).toLocaleTimeString('fr-FR')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
