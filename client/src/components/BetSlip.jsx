import { useState } from 'react';
import { Trash2, Ticket, ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSlip } from '../context/SlipContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatEUR } from '../api.js';

export default function BetSlip() {
  const { items, stakeEUR, setStakeEUR, totalOdds, potentialWinCents, placing, message, remove, clear, place } = useSlip();
  const { user, balanceCents } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const isOpen = items.length > 0 || !collapsed;

  return (
    <aside className="card p-4 sticky top-20 h-fit">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-2 font-bold text-sm hover:text-white"
        >
          <Ticket className="w-4 h-4 text-[#e11d48]" />
          <span>Panier de paris</span>
          {items.length > 0 && (
            <span className="bg-[#e11d48] text-white text-xs px-2 py-0.5 rounded-full">{items.length}</span>
          )}
          {items.length === 0 && (collapsed ? <ChevronDown className="w-4 h-4 text-zinc-500" /> : <ChevronUp className="w-4 h-4 text-zinc-500" />)}
        </button>
        {items.length > 0 && (
          <button onClick={clear} className="text-xs text-zinc-400 hover:text-white flex items-center gap-1">
            <Trash2 className="w-3.5 h-3.5" />Vider
          </button>
        )}
      </div>

      {isOpen && (
        <div className="mt-3 pt-3 border-t border-[#252b36]">
          {items.length === 0 ? (
            <div className="text-center py-4 text-xs text-zinc-500">
              Cliquez sur une cote pour ajouter une sélection à votre ticket.
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((it) => (
                <div key={it.selectionId} className="bg-[#171b23] border border-[#252b36] rounded-lg p-3 relative">
                  <button
                    onClick={() => remove(it.selectionId)}
                    className="absolute top-2 right-2 text-zinc-500 hover:text-[#ef4444]"
                    title="Retirer"
                  >
                    ×
                  </button>
                  <div className="text-xs text-zinc-400 truncate pr-4">{it.matchTitle}</div>
                  <div className="text-xs text-zinc-500">{it.marketName}</div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-sm font-semibold text-white">{it.label}</span>
                    <span className="text-sm font-bold text-[#e11d48] tabular-nums">{Number(it.odds).toFixed(2)}</span>
                  </div>
                </div>
              ))}

              <div className="pt-2 border-t border-[#252b36] space-y-2">
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>Type</span>
                  <span className="font-semibold text-zinc-200">{items.length === 1 ? 'Simple' : `Combiné (${items.length})`}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Cote totale</span>
                  <span className="font-bold text-white tabular-nums">{totalOdds.toFixed(2)}</span>
                </div>

                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Mise virtuelle (€)</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={stakeEUR}
                    onChange={(e) => setStakeEUR(e.target.value)}
                    className="w-full bg-[#0b0d10] border border-[#252b36] rounded-lg px-3 py-2 text-sm font-semibold text-white focus:outline-none focus:border-[#e11d48]"
                  />
                  <div className="grid grid-cols-4 gap-1.5 mt-1.5">
                    {[10, 50, 100, 500].map((v) => (
                      <button
                        key={v}
                        onClick={() => setStakeEUR(String(v))}
                        className="text-xs py-1 rounded bg-[#1c212b] hover:bg-[#252b36] text-zinc-300"
                      >
                        {v}€
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between text-sm pt-1">
                  <span className="text-zinc-400">Gain potentiel</span>
                  <span className="font-bold text-[#22c55e] tabular-nums">{formatEUR(potentialWinCents)}</span>
                </div>

                {user ? (
                  <button
                    onClick={place}
                    disabled={placing || Number(stakeEUR) * 100 > balanceCents || Number(stakeEUR) <= 0}
                    className="w-full py-2.5 rounded-lg bg-[#e11d48] hover:bg-[#f43f5e] disabled:opacity-40 text-white font-bold text-sm transition"
                  >
                    {placing ? 'Validation…' : 'Valider le pari'}
                  </button>
                ) : (
                  <Link
                    to="/login"
                    className="block text-center w-full py-2.5 rounded-lg bg-[#e11d48] hover:bg-[#f43f5e] text-white font-bold text-sm transition"
                  >
                    Connectez-vous pour parier
                  </Link>
                )}
              </div>
            </div>
          )}

          {message && (
            <div className={`mt-3 text-xs rounded-lg p-2.5 border ${
              message.type === 'ok'
                ? 'bg-emerald-950/50 border-emerald-700/50 text-emerald-300'
                : 'bg-rose-950/50 border-rose-700/50 text-rose-300'
            }`}>
              {message.text}
            </div>
          )}

          <div className="mt-3 pt-2.5 border-t border-[#252b36] text-[11px] text-zinc-500">
            Monnaie 100% fictive (€ virtuels).
          </div>
        </div>
      )}
    </aside>
  );
}
