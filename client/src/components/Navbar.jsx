import { Link, useLocation } from 'react-router-dom';
import { Flame, Home, Trophy, Ticket, Shield, User, LogOut, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatEUR } from '../api.js';
import SearchBar from './SearchBar.jsx';

export default function Navbar() {
  const { user, balanceCents, logout } = useAuth();
  const { pathname } = useLocation();

  const linkCls = (to) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
      pathname === to ? 'bg-[#e11d48] text-white' : 'text-zinc-300 hover:bg-[#1c212b] hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#0e1116]/95 backdrop-blur border-b border-[#252b36]">
      <div className="max-w-[1440px] mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 font-black text-xl tracking-tight">
            <span className="w-8 h-8 rounded-lg bg-[#e11d48] flex items-center justify-center text-white text-sm">OS</span>
            <span className="text-white">ODD<span className="text-[#e11d48]">SCORE</span></span>
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            <Link to="/" className={linkCls('/')}><Home className="w-4 h-4" />Accueil</Link>
            <Link to="/live" className={linkCls('/live')}><Flame className="w-4 h-4" />En direct</Link>
            <Link to="/sports/football" className={linkCls('/sports/football')}>⚽ Football</Link>
            <Link to="/sports/basketball" className={linkCls('/sports/basketball')}>🏀 NBA</Link>
            <Link to="/sports/nhl" className={linkCls('/sports/nhl')}>🏒 NHL</Link>
            <Link to="/sports/tennis" className={linkCls('/sports/tennis')}>🎾 Tennis</Link>
            <Link to="/bets" className={linkCls('/bets')}><Ticket className="w-4 h-4" />Mes paris</Link>
            <Link to="/leaderboard" className={linkCls('/leaderboard')}><Trophy className="w-4 h-4" />Classement</Link>
            {user?.role === 'admin' && (
              <Link to="/admin" className={linkCls('/admin')}><Shield className="w-4 h-4" />Admin</Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <SearchBar />
          {user ? (
            <>
              <div className="hidden sm:flex items-center gap-2 bg-[#171b23] border border-[#252b36] rounded-lg px-3 py-1.5 text-sm">
                <span className="text-zinc-400">Solde</span>
                <span className="font-bold text-[#22c55e]">{formatEUR(balanceCents)}</span>
              </div>
              <Link to="/profile" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1c212b] hover:bg-[#252b36] text-sm font-medium">
                <User className="w-4 h-4 text-zinc-400" />
                <span>{user.username}</span>
              </Link>
              <button onClick={logout} className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1c212b]" title="Déconnexion">
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <Link to="/login" className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e11d48] hover:bg-[#f43f5e] text-white text-sm font-semibold transition">
              <LogIn className="w-4 h-4" />Connexion
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
