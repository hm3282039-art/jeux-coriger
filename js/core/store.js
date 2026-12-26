// Sauvegarde locale (localStorage) de l'état du jeu.

const KEY = 'betlive:v1';

export function saveGame(storage, data) {
  storage.setItem(KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
}

export function loadGame(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!Array.isArray(data.matches) || !data.wallet || !Array.isArray(data.wallet.bets)) return null;
    return data;
  } catch {
    return null;
  }
}

export function clearGame(storage) {
  storage.removeItem(KEY);
}
