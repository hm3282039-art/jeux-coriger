// Shared sport-engine math: team strength, expected goals, Poisson projection,
// and probability -> decimal odds conversion (with bookmaker margin).
import { clamp, poissonPMF } from '../util.js';

export const BOOKMAKER_MARGIN = 0.08;

// Derive a 0..1 "power" for a team from its starter ratings, team strength and form.
export function teamPower({ avgRating, strength, form }) {
  const p = 0.6 * (avgRating / 100) + 0.25 * (strength / 100) + 0.15 * (form / 100);
  return clamp(p, 0.35, 0.97);
}

// Expected goals per 90 minutes for both teams given their powers.
// homeAdvantage multiplies the home team's output (domicile bonus).
export function computeRates(homePower, awayPower, homeAdvantage = 1) {
  const base = 2.55; // total goals baseline for a balanced, average match
  const homeShare = homePower / (homePower + awayPower);
  const total = base * (0.62 + 0.38 * ((homePower + awayPower) / 2));
  const homePer90 = total * homeShare * homeAdvantage;
  const awayPer90 = total * (1 - homeShare);
  return { homePer90, awayPer90 };
}

// Project the final-score distribution (map "hg-ag" -> probability) given the
// current score and the minutes remaining. Used both pre-match (90 min left)
// and live (score + remaining time) so odds stay coherent with the match.
export function projectDistribution(homeGoals, awayGoals, homePer90, awayPer90, minutesRemaining, cap = 8) {
  const hRem = Math.max(0, homePer90 * (minutesRemaining / 90));
  const aRem = Math.max(0, awayPer90 * (minutesRemaining / 90));
  const dist = {};
  let total = 0;
  for (let h = 0; h <= cap; h++) {
    for (let a = 0; a <= cap; a++) {
      const p = poissonPMF(hRem, h) * poissonPMF(aRem, a);
      if (p <= 0) continue;
      const key = `${homeGoals + h}-${awayGoals + a}`;
      dist[key] = (dist[key] || 0) + p;
      total += p;
    }
  }
  // Normalise (handles tiny floating drift).
  if (total > 0) for (const k of Object.keys(dist)) dist[k] /= total;
  return dist;
}

// Convert a list of outcome probabilities into decimal odds with a margin
// (overround). `margin` is the bookmaker's edge applied to every outcome.
export function probabilitiesToOdds(probs, margin = BOOKMAKER_MARGIN) {
  const sum = probs.reduce((a, b) => a + b, 0) || 1;
  const norm = probs.map((p) => p / sum);
  const scaled = norm.map((p) => p * (1 + margin));
  return scaled.map((p) => Math.round((1 / p) * 100) / 100);
}

// Aggregate a distribution into 1X2 probabilities.
export function distributionTo1X2(dist) {
  let home = 0, draw = 0, away = 0;
  for (const [k, p] of Object.entries(dist)) {
    const [h, a] = k.split('-').map(Number);
    if (h > a) home += p;
    else if (h < a) away += p;
    else draw += p;
  }
  return { home, draw, away };
}

// Sample from a Poisson distribution (Knuth). For small lambda (our case) it's fine.
export function poissonSample(lambda) {
  if (lambda <= 0) return 0;
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L);
  return k - 1;
}

// Average a numeric array.
export function avg(arr) {
  if (!arr.length) return 50;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}
