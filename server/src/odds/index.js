// Odds engine: converts outcome probabilities into decimal odds with a margin.
// Odds are virtual and never presented as real bookmaker prices.
import { CONFIG } from '../config.js';

export const MARGIN = CONFIG.BOOKMAKER_MARGIN;

// Decimal odds from an outcome probability, including the bookmaker margin.
export function probToOdds(prob, margin = MARGIN) {
  if (!prob || prob <= 0) return null; // cannot price an impossible outcome
  const p = Math.min(prob, 0.98);
  return Math.round((1 / (p * (1 + margin))) * 100) / 100;
}

// Fair implied probability recovered from a decimal odd (strips the margin).
export function oddsToProb(odds, margin = MARGIN) {
  if (!odds || odds <= 1) return 0;
  return Math.min(0.99, 1 / (odds * (1 + margin)));
}
