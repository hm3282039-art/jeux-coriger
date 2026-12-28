import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await login(username, password);
      else await register(username, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-8 card p-6">
      <h1 className="text-2xl font-black text-center mb-1">
        ODD<span className="text-[#e11d48]">SCORE</span>
      </h1>
      <p className="text-xs text-zinc-400 text-center mb-5">
        Compte virtuel gratuit — 10 000,00 € fictifs offerts à l’inscription.
      </p>

      <div className="grid grid-cols-2 gap-1 bg-[#0b0d10] p-1 rounded-lg mb-4">
        <button
          onClick={() => setMode('login')}
          className={`py-2 rounded-md text-sm font-semibold ${mode === 'login' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'}`}
        >
          Connexion
        </button>
        <button
          onClick={() => setMode('register')}
          className={`py-2 rounded-md text-sm font-semibold ${mode === 'register' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'}`}
        >
          Inscription
        </button>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="text-xs text-zinc-400 block mb-1">Nom d’utilisateur</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full bg-[#0b0d10] border border-[#252b36] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#e11d48]"
            placeholder="demo"
          />
        </div>
        <div>
          <label className="text-xs text-zinc-400 block mb-1">Mot de passe</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full bg-[#0b0d10] border border-[#252b36] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#e11d48]"
            placeholder="••••••••"
          />
        </div>
        {error && (
          <div className="text-xs text-rose-400 bg-rose-950/50 border border-rose-700/40 rounded-lg p-2.5">
            {error}
          </div>
        )}
        <button
          disabled={busy}
          className="w-full py-2.5 rounded-lg bg-[#e11d48] hover:bg-[#f43f5e] text-white font-bold text-sm transition disabled:opacity-50"
        >
          {busy ? 'Chargement…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
        </button>
      </form>

      <div className="mt-4 pt-4 border-t border-[#252b36] text-xs text-zinc-500 space-y-1">
        <div>Comptes de démonstration :</div>
        <div>• Utilisateur : <code className="text-zinc-300">demo</code> / <code className="text-zinc-300">demo1234</code></div>
        <div>• Admin : <code className="text-zinc-300">admin</code> / <code className="text-zinc-300">admin1234</code></div>
      </div>
    </div>
  );
}
