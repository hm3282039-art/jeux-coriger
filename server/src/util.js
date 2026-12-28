// Shared helpers.
import crypto from 'crypto';

export function uuid() {
  return crypto.randomUUID();
}

// Convert cents -> "10 000,00 €" style string (French formatting).
export function formatEUR(cents) {
  const negative = cents < 0;
  const value = Math.abs(cents) / 100;
  const str = value.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return (negative ? '-' : '') + str + ' €';
}

export function nowISO() {
  return new Date().toISOString();
}

// Deterministic-ish clamp.
export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Weighted random pick: items = [{value, weight}]
export function weightedPick(items, rng = Math.random) {
  const total = items.reduce((s, i) => s + i.weight, 0);
  if (total <= 0) return items[Math.floor(rng() * items.length)]?.value;
  let r = rng() * total;
  for (const it of items) {
    r -= it.weight;
    if (r <= 0) return it.value;
  }
  return items[items.length - 1].value;
}

// Poisson probability P(X = k) for mean lambda.
export function poissonPMF(lambda, k) {
  if (k < 0) return 0;
  let logP = -lambda + k * Math.log(lambda) - logFact(k);
  return Math.exp(logP);
}
function logFact(n) {
  let s = 0;
  for (let i = 2; i <= n; i++) s += Math.log(i);
  return s;
}

// Cumulative Poisson P(X <= k).
export function poissonCDF(lambda, k) {
  let sum = 0;
  for (let i = 0; i <= k; i++) sum += poissonPMF(lambda, i);
  return sum;
}

export function round2(n) {
  return Math.round(n * 100) / 100;
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
