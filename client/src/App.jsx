import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Ticket, X } from 'lucide-react';
import { useSlip } from './context/SlipContext.jsx';
import Navbar from './components/Navbar.jsx';
import BetSlip from './components/BetSlip.jsx';
import HomePage from './pages/HomePage.jsx';
import LivePage from './pages/LivePage.jsx';
import SportPage from './pages/SportPage.jsx';
import MatchPage from './pages/MatchPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import BetsPage from './pages/BetsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

export default function App() {
  const { items } = useSlip();
  const [mobileSlipOpen, setMobileSlipOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0d10] text-zinc-100">
      <Navbar />
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <div className="min-w-0">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/live" element={<LivePage />} />
            <Route path="/sports/:sport" element={<SportPage />} />
            <Route path="/match/:id" element={<MatchPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/bets" element={<BetsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Routes>
        </div>
        <div className="hidden lg:block">
          <BetSlip />
        </div>
      </main>

      {/* Mobile BetSlip FAB & Drawer */}
      <button
        onClick={() => setMobileSlipOpen(true)}
        className="lg:hidden fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-[#e11d48] hover:bg-[#f43f5e] text-white font-bold text-sm shadow-xl shadow-rose-950/60"
      >
        <Ticket className="w-4 h-4" />
        <span>Panier</span>
        {items.length > 0 && (
          <span className="bg-white text-[#e11d48] text-xs font-black px-1.5 py-0.5 rounded-full">
            {items.length}
          </span>
        )}
      </button>

      {mobileSlipOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/70 flex items-end" onClick={() => setMobileSlipOpen(false)}>
          <div className="w-full max-h-[85vh] overflow-y-auto bg-[#0b0d10] border-t border-[#252b36] rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end mb-2">
              <button onClick={() => setMobileSlipOpen(false)} className="p-1.5 rounded-lg bg-[#171b23] text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <BetSlip />
          </div>
        </div>
      )}

      <footer className="border-t border-[#252b36] py-4 text-center text-xs text-zinc-500">
        ODDSCORE — Plateforme de simulation sportive et paris virtuels (€ fictifs uniquement).
      </footer>
    </div>
  );
}
