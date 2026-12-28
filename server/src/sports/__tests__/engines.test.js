import { describe, it, expect } from 'vitest';
import { football } from '../football.js';
import basketball from '../basketball.js';
import nhl from '../nhl.js';
import { probToOdds, oddsToProb } from '../../odds/index.js';

const mockCtx = {
  home: { team: { id: 1, short_name: 'HOM', strength: 85, homeAdvantage: 1.05 }, players: [{ id: 1, name: 'P1', rating: 85, form: 70, pos: 'ST' }] },
  away: { team: { id: 2, short_name: 'AWY', strength: 80, homeAdvantage: 1.0 }, players: [{ id: 2, name: 'P2', rating: 80, form: 70, pos: 'ST' }] },
};

describe('Odds engine', () => {
  it('returns null for impossible probabilities', () => {
    expect(probToOdds(0)).toBeNull();
    expect(probToOdds(-0.2)).toBeNull();
  });

  it('converts probabilities to decimal odds and back coherently', () => {
    const odds = probToOdds(0.5);
    expect(odds).toBeGreaterThan(1.0);
    expect(odds).toBeLessThan(2.0);
    const p = oddsToProb(odds);
    expect(p).toBeCloseTo(0.5, 1);
  });
});

describe('Football evaluate()', () => {
  const match = { home_score: 2, away_score: 1 };
  const state = { firstScorer: 'home' };

  it('evaluates 1x2, over_under, btts, and correct_score', () => {
    expect(football.evaluate('1x2', '1x2_home', match, state)).toBe('won');
    expect(football.evaluate('1x2', '1x2_away', match, state)).toBe('lost');
    expect(football.evaluate('over_under', 'ou_over_2.5', match, state)).toBe('won');
    expect(football.evaluate('over_under', 'ou_under_2.5', match, state)).toBe('lost');
    expect(football.evaluate('btts', 'btts_yes', match, state)).toBe('won');
    expect(football.evaluate('correct_score', 'cs_2-1', match, state)).toBe('won');
    expect(football.evaluate('correct_score', 'cs_0-0', match, state)).toBe('lost');
  });
});

describe('Team sport handicap key alignment', () => {
  for (const [name, engine] of [['basketball', basketball], ['nhl', nhl]]) {
    it(`${name}: all marketSpecs outcome_keys exist in outcomeProbabilities`, () => {
      const match = { current_period: 1, clock_seconds: 0, period_length: 720, home_score: 0, away_score: 0 };
      const state = engine.createState(match, mockCtx);
      const probs = engine.outcomeProbabilities(match, state, mockCtx);
      const specs = engine.marketSpecs(mockCtx);
      for (const spec of specs) {
        for (const sel of spec.selections) {
          expect(probs).toHaveProperty(sel.outcome_key);
        }
      }
    });
  }
});
