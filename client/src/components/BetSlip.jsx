import { useState } from 'react';
import { Trash2, ChevronDown, ChevronUp, HandCoins, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSlip } from '../context/SlipContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatEUR } from '../api.js';

export default function BetSlip({ onClose }) {
  const { items, stakeEUR, setStakeEUR, totalOdds, potentialWinCents, placing, message, remove, clear, place } = useSlip();
  const { user, balanceCents } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className="card p-0 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
        <span className="font-bold text-sm">
          {items.length} sélection{items.length > 1 ? 's' : ''}
        </span>
        <div className="flex items-center gap-1">
          {items.length > 0 && (
            <button onClick={clear} className="text-xs text-zinc-500 hover:text-[#d81f2a] flex items-center gap-1 px-2 py-1 rounded hover:bg-zinc-100">
              <Trash2 className="w-3.5 h-3.5" />Vider
            </button>
          )}
          {items.length === 0 && (
            <button onClick={() => setCollapsed((v) => !v)} className="p-1 text-zinc-400 hover:text-zinc-700">
              {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-700 lg:hidden">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-col">
        {/* Empty state — "Place un nouveau pari" */}
        {items.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <div className="text-5xl mb-3 select-none" aria-hidden>🤞</div>
            <div className="font-black italic text-lg text-zinc-800">Place un nouveau pari</div>
            <p className="text-xs text-zinc-500 mt-1 italic">On croise les doigts pour toi !</p>
            <p className="text-[11px] text-zinc-400 mt-4">
              Cliquez sur une cote jaune pour ajouter une sélection à votre ticket.
            </p>
          </div>
        ) : (
          <div className="max-h-[45vh] overflow-y-auto thin-scroll divide-y divide-zinc-100">
            {items.map((it) => (
              <div key={it.selectionId} className="px-4 py-3 relative">
                <button
                  onClick={() => remove(it.selectionId)}
                  className="absolute top-2.5 right-2.5 text-zinc-400 hover:text-[#d81f2a]"
                  title="Retirer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-start justify-between gap-2 pr-4">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-zinc-500 truncate">{it.matchTitle}</div>
                    <div className="text-sm font-bold text-zinc-900 truncate">{it.label}</div>
                    <div className="text-[10px] text-zinc-400 truncate">{it.marketName}</div>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <span className="px-2 py-0.5 rounded bg-[#ffd200] text-[#161b26] text-xs font-black tabular-nums">
                      {Number(it.odds).toFixed(2)}
                    </span>
                    {it.matchStatus === 'live' && (
                      <span className="text-[9px] font-bold text-[#d81f2a] mt-1">● EN DIRECT</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Stake & validation */}
        {items.length > 0 && (
          <div className="border-t border-zinc-200 px-4 py-3 space-y-2.5">
            <div className="flex justify-between text-xs text-zinc-500">
              <span>{items.length === 1 ? 'Pari simple' : `Combiné (${items.length})`}</span>
              <span>Cote totale <strong className="text-zinc-900 tabular-nums">{totalOdds.toFixed(2)}</strong></span>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-zinc-500 block mb-1">Mise (virtuelle €)</label>
              <input
                type="number"
                min="1"
                step="1"
                value={stakeEUR}
                onChange={(e) => setStakeEUR(e.target.value)}
                className="w-full bg-white border border-zinc-300 rounded-md px-3 py-2 text-sm font-bold text-zinc-900 focus:outline-none focus:border-[#d81f2a]"
              />
              <div className="grid grid-cols-4 gap-1.5 mt-1.5">
                {[10, 50, 100, 500].map((v) => (
                  <button
                    key={v}
                    onClick={() => setStakeEUR(String(v))}
                    className="text-[11px] py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold"
                  >
                    {v}€
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between bg-zinc-50 border border-zinc-200 rounded-md px-3 py-2">
              <span className="text-xs font-semibold text-zinc-500">Gains possibles</span>
              <span className="font-black text-zinc-900 tabular-nums">{formatEUR(potentialWinCents)}</span>
            </div>

            {user ? (
              <button
                onClick={place}
                disabled={placing || Number(stakeEUR) * 100 > balanceCents || Number(stakeEUR) <= 0}
                className="w-full py-2.5 rounded-md bg-[#f4a3aa] hover:bg-[#d81f2a] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm transition"
              >
                {placing ? 'Validation…' : 'Parier'}
              </button>
            ) : (
              <Link
                to="/login"
                className="block text-center w-full py-2.5 rounded-md bg-[#d81f2a] hover:bg-[#ee2f3a] text-white font-bold text-sm transition"
              >
                Se connecter pour parier
              </Link>
            )}

            {message && (
              <div className={`text-xs rounded-md p-2.5 border ${
                message.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}>
                {message.text}
              </div>
            )}

            <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-400 pt-0.5">
              <HandCoins className="w-3 h-3" />
              Monnaie 100% fictive (€ virtuels).
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
