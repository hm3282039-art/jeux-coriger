const TOKEN_KEY = 'oddscore_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api(path, opts = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(opts.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function formatEUR(cents) {
  const v = (Number(cents || 0) / 100);
  return v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

export function formatClock(seconds, period, sport) {
  const s = Math.max(0, Math.floor(seconds || 0));
  if (sport === 'football') {
    const total = period === 2 ? 2700 + s : s;
    const min = Math.floor(total / 60);
    const sec = total % 60;
    return `${min}'${String(sec).padStart(2, '0')}`;
  }
  const min = Math.floor(s / 60);
  const sec = s % 60;
  return `P${period || 1} ${min}:${String(sec).padStart(2, '0')}`;
}
