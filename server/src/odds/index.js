// Odds engine: converts outcome probabilities into decimal odds with a margin.
// Odds are virtual and never presented as real bookmaker prices.
import { CONFIG } from '../config.js';

export const MARGIN = CONFIG.BOOKMAKER_MARGIN;

// Decimal odds from an outcome probability, including the bookmaker margin.
export function probToOdds(prob, margin = MARGIN) {
  if (!prob || prob <= 0) return null; // cannot price an impossible outcome
  const p = Math.min(prob, 0.98);
  // Decimal odds can never go below 1.01 (a probability close to 1 with the
  // margin applied would otherwise produce an invalid sub-1.00 price).
  return Math.max(1.01, Math.round((1 / (p * (1 + margin))) * 100) / 100);
}

// Fair implied probability recovered from a decimal odd (strips the margin).
export function oddsToProb(odds, margin = MARGIN) {
  if (!odds || odds <= 1) return 0;
  return Math.min(0.99, 1 / (odds * (1 + margin)));
}
