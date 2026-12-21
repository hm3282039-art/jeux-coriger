/* ============================================================
   state.js — État du jeu + sauvegarde (localStorage)
   ============================================================ */

"use strict";

const SAVE_KEY = "idle-legends-save-v1";

/** État par défaut d'une nouvelle partie. */
function defaultState() {
  return {
    hero: {
      level: 1,
      xp: 0,
      hp: 100,
      gold: 0,
      kills: 0,
      upgrades: { sword: 0, armor: 0, boots: 0, regen: 0, amulet: 0 },
    },
    enemyLevel: 1,     // niveau de l'ennemi actuel (progresse tout seul)
    lastSeen: Date.now(),
  };
}

/** Charge la partie sauvegardée, ou crée une nouvelle partie. */
function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    // Fusion défensive : on garde les valeurs sauvegardées, on complète le reste.
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      hero: { ...base.hero, ...parsed.hero, upgrades: { ...base.hero.upgrades, ...(parsed.hero?.upgrades || {}) } },
    };
  } catch {
    return defaultState();
  }
}

/** Sauvegarde l'état actuel (avec horodatage pour le hors-ligne). */
function saveState(state) {
  state.lastSeen = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* stockage indisponible : on ignore silencieusement */
  }
}

/** Efface la sauvegarde (nouvelle partie). */
function wipeState() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}
