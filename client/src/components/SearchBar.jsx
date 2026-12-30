import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trophy, CalendarDays } from 'lucide-react';
import { api } from '../api.js';
import TeamLogo from './TeamLogo.jsx';

const EMPTY = { teams: [], competitions: [], matches: [] };

// Global search (clubs, compétitions, matchs) — bookmaker-style search field.
export default function SearchBar({ onNavigate }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults(EMPTY);
      return;
    }
    const t = setTimeout(() => {
      api(`/matches/search?q=${encodeURIComponent(q.trim())}`)
        .then((r) => { setResults(r || EMPTY); setOpen(true); })
        .catch(() => setResults(EMPTY));
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  const close = () => { setOpen(false); setQ(''); onNavigate?.(); };
  const hasAny = results.teams?.length || results.competitions?.length || results.matches?.length;

  return (
    <div ref={ref} className="relative w-40 sm:w-56 lg:w-64">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => hasAny && setOpen(true)}
          placeholder="Joueur, équipe, compétition…"
          className="w-full bg-white rounded-md pl-8 pr-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-white/60"
        />
      </div>
      {open && hasAny && (
        <div className="absolute top-full mt-1.5 left-0 w-72 sm:w-80 bg-white text-zinc-900 rounded-lg shadow-2xl border border-zinc-200 overflow-hidden z-50 max-h-[420px] overflow-y-auto thin-scroll">
          {results.teams?.length > 0 && (
            <div>
              <div className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase text-zinc-400 tracking-wide">Équipes</div>
              {results.teams.map((t) => (
                <Link
                  key={`t-${t.id}`}
                  to={`/sports/${t.sport}`}
                  onClick={close}
                  className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-zinc-100 transition"
                >
                  <TeamLogo team={{ short: t.short_name }} size="sm" sport={t.sport} />
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{t.name}</div>
                    <div className="text-[10px] text-zinc-500 uppercase">{t.sport}</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {results.competitions?.length > 0 && (
            <div className="border-t border-zinc-100">
              <div className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase text-zinc-400 tracking-wide">Compétitions</div>
              {results.competitions.map((c) => (
                <Link
                  key={`c-${c.id}`}
                  to={`/sports/${c.sport}`}
                  onClick={close}
                  className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-zinc-100 transition"
                >
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{c.name}</div>
                    <div className="text-[10px] text-zinc-500">{c.season}</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {results.matches?.length > 0 && (
            <div className="border-t border-zinc-100">
              <div className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase text-zinc-400 tracking-wide">Matchs</div>
              {results.matches.map((m) => (
                <Link
                  key={`m-${m.id}`}
                  to={`/match/${m.id}`}
                  onClick={close}
                  className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-zinc-100 transition"
                >
                  <CalendarDays className="w-4 h-4 text-zinc-400" />
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{m.home_name} — {m.away_name}</div>
                    <div className="text-[10px] text-zinc-500 uppercase">
                      {m.sport} · {m.status === 'live' ? 'En direct' : m.status === 'finished' ? 'Terminé' : 'À venir'}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
