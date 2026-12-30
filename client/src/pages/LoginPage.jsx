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
    <div className="max-w-md mx-auto mt-6 card p-6">
      <h1 className="text-2xl font-black text-center mb-1">
        ODD<span className="text-[#d81f2a]">SCORE</span>
      </h1>
      <p className="text-xs text-zinc-500 text-center mb-5">
        Compte virtuel gratuit — 10 000,00 € fictifs offerts à l’inscription.
      </p>

      <div className="grid grid-cols-2 gap-1 bg-zinc-100 p-1 rounded-lg mb-4">
        <button
          onClick={() => setMode('login')}
          className={`py-2 rounded-md text-sm font-bold transition ${mode === 'login' ? 'bg-[#d81f2a] text-white' : 'text-zinc-500'}`}
        >
          Connexion
        </button>
        <button
          onClick={() => setMode('register')}
          className={`py-2 rounded-md text-sm font-bold transition ${mode === 'register' ? 'bg-[#d81f2a] text-white' : 'text-zinc-500'}`}
        >
          Inscription
        </button>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-zinc-600 block mb-1">Nom d’utilisateur</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="input-light"
            placeholder="demo"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-zinc-600 block mb-1">Mot de passe</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="input-light"
            placeholder="••••••••"
          />
        </div>
        {error && (
          <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-md p-2.5">
            {error}
          </div>
        )}
        <button
          disabled={busy}
          className="btn-red w-full py-2.5 text-sm disabled:opacity-50"
        >
          {busy ? 'Chargement…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
        </button>
      </form>

      <div className="mt-4 pt-4 border-t border-zinc-200 text-xs text-zinc-500 space-y-1">
        <div>Comptes de démonstration :</div>
        <div>• Utilisateur : <code className="text-zinc-800 bg-zinc-100 px-1 rounded">demo</code> / <code className="text-zinc-800 bg-zinc-100 px-1 rounded">demo1234</code></div>
        <div>• Admin : <code className="text-zinc-800 bg-zinc-100 px-1 rounded">admin</code> / <code className="text-zinc-800 bg-zinc-100 px-1 rounded">admin1234</code></div>
      </div>
    </div>
  );
}
