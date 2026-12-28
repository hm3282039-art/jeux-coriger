import { Routes, Route } from 'react-router-dom';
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
      <footer className="border-t border-[#252b36] py-4 text-center text-xs text-zinc-500">
        ODDSCORE — Plateforme de simulation sportive et paris virtuels (€ fictifs uniquement).
      </footer>
    </div>
  );
}
