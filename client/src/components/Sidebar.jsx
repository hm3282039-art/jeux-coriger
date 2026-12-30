import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, ChevronDown, ChevronRight, CircleDot } from 'lucide-react';
import { api } from '../api.js';

const SPORT_ICONS = {
  football: '⚽',
  basketball: '🏀',
  nhl: '🏒',
  tennis: '🎾',
};

const COMP_COLORS = ['#1e5bd6', '#d81f2a', '#0e7c3a', '#7c3aed', '#ea580c', '#0891b2'];

export default function Sidebar({ activeCompetition, onPickCompetition }) {
  const [comps, setComps] = useState([]);
  const [sports, setSports] = useState([]);

  useEffect(() => {
    api('/matches/competitions').then(setComps).catch(() => setComps([]));
    api('/matches/sports').then(setSports).catch(() => setSports([]));
  }, []);

  return (
    <aside className="hidden lg:flex flex-col gap-4 w-[250px] shrink-0">
      {/* Top des compétitions */}
      <div className="card p-3">
        <h2 className="font-black text-sm mb-2 px-1">Top des compétitions</h2>
        <div className="space-y-1">
          {comps.map((c, i) => {
            const active = activeCompetition === c.id;
            const live = c.liveCount || 0;
            return (
              <button
                key={c.id}
                onClick={() => onPickCompetition?.(active ? null : c.id)}
                className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left transition ${
                  active ? 'bg-[#fde8ea] text-[#d81f2a]' : 'hover:bg-zinc-100 text-zinc-800'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-black shrink-0"
                  style={{ backgroundColor: COMP_COLORS[i % COMP_COLORS.length] }}
                >
                  {c.sport === 'basketball' ? '🏀' : c.sport === 'nhl' ? '🏒' : c.sport === 'tennis' ? '🎾' : '⚽'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold truncate">{c.name}</span>
                  <span className="block text-[10px] text-zinc-500 truncate">
                    {c.sportName}
                    {c.upcomingCount > 0 && ` · ${c.upcomingCount} matchs`}
                  </span>
                </span>
                {live > 0 && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-[#d81f2a] shrink-0">
                    <CircleDot className="w-3 h-3 live-dot" />
                    {live}
                  </span>
                )}
                {active && <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
          {comps.length === 0 && (
            <div className="text-xs text-zinc-400 px-2 py-3">Aucune compétition.</div>
          )}
        </div>
      </div>

      {/* Sports */}
      <div className="card p-3">
        <h2 className="font-black text-sm mb-2 px-1">Sports</h2>
        <div className="space-y-1">
          {sports.map((s) => (
            <Link
              key={s.key}
              to={`/sports/${s.key}`}
              className="flex items-center justify-between px-2 py-2 rounded-lg text-xs font-semibold text-zinc-800 hover:bg-zinc-100 transition"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-base leading-none">{SPORT_ICONS[s.key] || '🏅'}</span>
                {s.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </Link>
          ))}
        </div>
      </div>

      {/* Info panel */}
      <div className="card p-3 bg-gradient-to-br from-[#121a2b] to-[#1d2a44] text-white">
        <div className="flex items-center gap-2 font-black text-sm">
          <Trophy className="w-4 h-4 text-[#ffd200]" />
          ODDSCORE Cup
        </div>
        <p className="text-[11px] text-white/70 mt-1.5 leading-relaxed">
          Monnaie 100% fictive. Cotes générées en direct par le moteur de simulation interne.
        </p>
        <Link to="/bets" className="mt-3 inline-block text-[11px] font-bold text-[#ffd200] hover:underline">
          Voir mes paris →
        </Link>
      </div>
    </aside>
  );
}
