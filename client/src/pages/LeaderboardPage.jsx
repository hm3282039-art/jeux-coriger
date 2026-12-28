import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { api, formatEUR } from '../api.js';

export default function LeaderboardPage() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    api('/matches/leaderboard').then(setRows);
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black flex items-center gap-2">
        <Trophy className="w-6 h-6 text-amber-400" />
        Classement des joueurs
      </h1>
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-[#171b23] text-zinc-400 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">#</th>
              <th className="text-left px-4 py-3">Joueur</th>
              <th className="text-right px-4 py-3">Paris gagnés</th>
              <th className="text-right px-4 py-3">Solde virtuel</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className="border-t border-[#252b36]">
                <td className="px-4 py-3 font-bold text-zinc-400">{i + 1}</td>
                <td className="px-4 py-3 font-semibold">{r.username}</td>
                <td className="px-4 py-3 text-right text-zinc-300">{r.wins} / {r.total}</td>
                <td className="px-4 py-3 text-right font-black text-[#22c55e]">{formatEUR(r.balance_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
