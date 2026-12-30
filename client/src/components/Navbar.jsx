import { Link, useLocation } from 'react-router-dom';
import { Ticket, Trophy, Shield, User, LogOut, LogIn, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatEUR } from '../api.js';
import SearchBar from './SearchBar.jsx';

export default function Navbar() {
  const { user, balanceCents, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const linkCls = (to) =>
    `px-3 py-2 rounded-md text-sm font-bold transition whitespace-nowrap ${
      pathname === to ? 'bg-black/25 text-white' : 'text-white/90 hover:bg-black/15'
    }`;

  const nav = (
    <>
      <Link to="/" className={linkCls('/')}>Sport</Link>
      <Link to="/live" className={linkCls('/live')}>Live</Link>
      <Link to="/sports/football" className={linkCls('/sports/football')}>Football</Link>
      <Link to="/sports/basketball" className={linkCls('/sports/basketball')}>Basketball</Link>
      <Link to="/sports/nhl" className={linkCls('/sports/nhl')}>Hockey sur glace</Link>
      <Link to="/sports/tennis" className={linkCls('/sports/tennis')}>Tennis</Link>
      <Link to="/bets" className={linkCls('/bets')}>Mes paris</Link>
      <Link to="/leaderboard" className={linkCls('/leaderboard')}>Classement</Link>
      {user?.role === 'admin' && <Link to="/admin" className={linkCls('/admin')}>Admin</Link>}
    </>
  );

  return (
    <header className="sticky top-0 z-40 shadow-md">
      {/* Responsible gaming banner */}
      <div className="bg-[#ffd200] text-[#161b26] text-[11px] sm:text-xs font-semibold px-4 py-1.5 text-center">
        Simulation 100% virtuelle — aucune monnaie réelle. Jouez de façon responsable.
      </div>

      {/* Red main bar */}
      <div className="bg-[#d81f2a]">
        <div className="max-w-[1500px] mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOpen((v) => !v)}
              className="lg:hidden p-2 rounded-md text-white hover:bg-black/15"
              aria-label="Menu"
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2 font-black text-xl tracking-tight text-white italic">
              <span className="w-7 h-7 rounded-md bg-white text-[#d81f2a] flex items-center justify-center text-xs not-italic">OS</span>
              ODDSCORE
            </Link>
          </div>

          <nav className="hidden lg:flex items-center gap-1">{nav}</nav>

          <div className="flex items-center gap-2">
            <SearchBar />
            {user ? (
              <>
                <div className="hidden md:flex items-center gap-2 bg-black/20 rounded-md px-3 py-1.5 text-sm text-white">
                  <span className="text-white/70 text-xs">Solde</span>
                  <span className="font-bold text-[#ffd200]">{formatEUR(balanceCents)}</span>
                </div>
                <Link
                  to="/profile"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-sm font-semibold"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline">{user.username}</span>
                </Link>
                <button onClick={logout} className="p-2 rounded-md text-white/80 hover:text-white hover:bg-black/20" title="Déconnexion">
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-md bg-white text-[#d81f2a] hover:bg-zinc-100 text-sm font-bold"
                >
                  Inscription
                </Link>
                <Link
                  to="/login"
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-black/20 hover:bg-black/30 text-white text-sm font-bold"
                >
                  <LogIn className="w-4 h-4" />Connexion
                </Link>
              </>
            )}
          </div>
        </div>

        {open && (
          <nav className="lg:hidden flex flex-wrap items-center gap-1 px-4 pb-3 border-t border-black/10">
            {nav}
          </nav>
        )}
      </div>
    </header>
  );
}
