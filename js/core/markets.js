// Modèle de cotes : probabilités issues d'une loi de Poisson sur les buts,
// recalculées à chaque minute selon le score et le temps restant.

export const MATCH_LENGTH = 90;   // minutes de jeu
export const MARGIN = 0.06;       // marge de la maison (~94 % de retour théorique)
export const MIN_ODDS = 1.05;
export const MAX_ODDS = 50;

const AVG_GOALS = 1.3;            // buts moyens par équipe pour un match équilibré
const HOME_ADVANTAGE = 1.08;

export const SELECTIONS = {
  '1': { market: 'Résultat final', label: 'Victoire domicile', short: '1' },
  X: { market: 'Résultat final', label: 'Match nul', short: 'X' },
  '2': { market: 'Résultat final', label: 'Victoire extérieur', short: '2' },
  O: { market: 'Plus / moins 2,5 buts', label: 'Plus de 2,5 buts', short: '+2,5' },
  U: { market: 'Plus / moins 2,5 buts', label: 'Moins de 2,5 buts', short: '-2,5' },
  Y: { market: 'Les deux équipes marquent', label: 'Oui', short: 'Oui' },
  N: { market: 'Les deux équipes marquent', label: 'Non', short: 'Non' },
  DC1X: { market: 'Double chance', label: 'Domicile ou nul', short: '1X' },
  DC12: { market: 'Double chance', label: 'Domicile ou extérieur', short: '12' },
  DCX2: { market: 'Double chance', label: 'Nul ou extérieur', short: 'X2' },
  O15: { market: 'Plus / moins 1,5 but', label: 'Plus de 1,5 but', short: '+1,5' },
  U15: { market: 'Plus / moins 1,5 but', label: 'Moins de 1,5 but', short: '-1,5' },
  O35: { market: 'Plus / moins 3,5 buts', label: 'Plus de 3,5 buts', short: '+3,5' },
  U35: { market: 'Plus / moins 3,5 buts', label: 'Moins de 3,5 buts', short: '-3,5' },
};

export const MARKET_ROWS = [
  { name: 'Résultat', keys: ['1', 'X', '2'] },
  { name: '2,5 buts', keys: ['O', 'U'] },
  { name: 'Les 2 marquent', keys: ['Y', 'N'] },
  { name: 'Double chance', keys: ['DC1X', 'DC12', 'DCX2'] },
  { name: '1,5 but', keys: ['O15', 'U15'] },
  { name: '3,5 buts', keys: ['O35', 'U35'] },
];

export const round2 = (x) => Math.round(x * 100) / 100;
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Buts attendus sur tout le match pour chaque équipe. */
export function expectedGoals(homeRating, awayRating) {
  const ratio = homeRating / awayRating;
  return {
    home: AVG_GOALS * HOME_ADVANTAGE * Math.pow(ratio, 1.2),
    away: AVG_GOALS * Math.pow(1 / ratio, 1.2),
  };
}

export function poisson(k, lambda) {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let p = Math.exp(-lambda);
  for (let i = 1; i <= k; i++) p *= lambda / i;
  return p;
}

/**
 * Probabilités des issues à partir du score actuel et des buts restant à marquer.
 * Retourne des probabilités normalisées pour '1', 'X', '2', 'O', 'U', 'Y', 'N'.
 */
export function outcomeProbabilities(homeGoals, awayGoals, lamHome, lamAway) {
  const K = 14;
  const ph = [];
  const pa = [];
  for (let k = 0; k < K; k++) {
    ph.push(poisson(k, lamHome));
    pa.push(poisson(k, lamAway));
  }
  const p = { '1': 0, X: 0, '2': 0, O: 0, Y: 0, O15: 0, O35: 0 };
  let total = 0;
  for (let i = 0; i < K; i++) {
    for (let j = 0; j < K; j++) {
      const w = ph[i] * pa[j];
      const h = homeGoals + i;
      const a = awayGoals + j;
      total += w;
      if (h > a) p['1'] += w;
      else if (h === a) p.X += w;
      else p['2'] += w;
      if (h + a > 2.5) p.O += w;
      if (h > 0 && a > 0) p.Y += w;
      if (h + a > 1.5) p.O15 += w;
      if (h + a > 3.5) p.O35 += w;
    }
  }
  for (const k of Object.keys(p)) p[k] /= total;
  return {
    ...p,
    U: 1 - p.O, N: 1 - p.Y, U15: 1 - p.O15, U35: 1 - p.O35,
    DC1X: p['1'] + p.X, DC12: p['1'] + p['2'], DCX2: p.X + p['2'],
  };
}

export function priceFromProbability(prob) {
  const raw = (1 - MARGIN) / Math.max(prob, 1e-9);
  return clamp(round2(raw), MIN_ODDS, MAX_ODDS);
}

/** Cotes actuelles d'un match (clés : voir SELECTIONS). */
export function computeOdds(match) {
  const remaining = Math.max(0, MATCH_LENGTH - match.minute) / MATCH_LENGTH;
  const p = outcomeProbabilities(
    match.score.home,
    match.score.away,
    match.lam.home * remaining,
    match.lam.away * remaining,
  );
  const odds = {};
  for (const key of Object.keys(SELECTIONS)) odds[key] = priceFromProbability(p[key]);
  return odds;
}

/** Le choix est-il gagnant avec ce score final ? */
export function settleSelection(key, home, away) {
  switch (key) {
    case '1': return home > away;
    case 'X': return home === away;
    case '2': return away > home;
    case 'O': return home + away > 2.5;
    case 'U': return home + away < 2.5;
    case 'Y': return home > 0 && away > 0;
    case 'DC1X': return home >= away;
    case 'DC12': return home !== away;
    case 'DCX2': return away >= home;
    case 'O15': return home + away > 1.5;
    case 'U15': return home + away < 1.5;
    case 'O35': return home + away > 3.5;
    case 'U35': return home + away < 3.5;
    case 'N': return !(home > 0 && away > 0);
    default: throw new Error(`Sélection inconnue : ${key}`);
  }
}
