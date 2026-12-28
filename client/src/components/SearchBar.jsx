import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../api.js';
import TeamLogo from './TeamLogo.jsx';

export default function SearchBar() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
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
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      api(`/matches/search?q=${encodeURIComponent(q.trim())}`)
        .then((r) => { setResults(r); setOpen(true); })
        .catch(() => setResults([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div ref={ref} className="relative hidden xl:block w-52">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder="Rechercher un club…"
          className="w-full bg-[#171b23] border border-[#252b36] rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-[#e11d48]"
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute top-full mt-1 left-0 right-0 bg-[#12151b] border border-[#252b36] rounded-lg shadow-xl overflow-hidden z-50 max-h-64 overflow-y-auto">
          {results.map((t) => (
            <Link
              key={t.id}
              to={`/sports/${t.sport}`}
              onClick={() => { setOpen(false); setQ(''); }}
              className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-[#1c212b] transition"
            >
              <TeamLogo team={{ short: t.short_name }} size="sm" sport={t.sport} />
              <div className="min-w-0">
                <div className="font-semibold text-zinc-200 truncate">{t.name}</div>
                <div className="text-[10px] text-zinc-500 uppercase">{t.sport}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
