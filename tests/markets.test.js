import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeOdds, expectedGoals, settleSelection, MARGIN } from '../js/core/markets.js';

const baseMatch = (overrides = {}) => ({
  minute: 0,
  score: { home: 0, away: 0 },
  lam: expectedGoals(80, 80),
  ...overrides,
});

test('cotes 1X2 cohérentes : somme des probabilités implicites ≈ 1 / (1 - marge)', () => {
  const odds = computeOdds(baseMatch());
  const implied = 1 / odds['1'] + 1 / odds.X + 1 / odds['2'];
  assert.ok(Math.abs(implied - 1 / (1 - MARGIN)) < 0.03, `implied=${implied}`);
});

test('cotes dans les bornes', () => {
  const odds = computeOdds(baseMatch({ lam: expectedGoals(90, 60) }));
  for (const v of Object.values(odds)) {
    assert.ok(v >= 1.05 && v <= 50, `odds hors bornes: ${v}`);
  }
});

test('fin de match : une équipe menée 2-0 à la 90e minute a une cote maximale', () => {
  const odds = computeOdds(baseMatch({ minute: 90, score: { home: 0, away: 2 } }));
  assert.equal(odds['1'], 50);
  assert.equal(odds['2'], 1.05);
  assert.equal(odds.O, 50);   // 2 buts marqués, plus aucun but attendu : « plus de 2,5 » impossible
  assert.equal(odds.U, 1.05); // « moins de 2,5 » quasi certain
});

test('les cotes changent quand le score évolue', () => {
  const before = computeOdds(baseMatch({ minute: 30 }));
  const after = computeOdds(baseMatch({ minute: 30, score: { home: 1, away: 0 } }));
  assert.ok(after['1'] < before['1'], 'la cote de victoire domicile doit baisser après un but');
});

test('règlement des sélections', () => {
  assert.equal(settleSelection('1', 2, 1), true);
  assert.equal(settleSelection('X', 1, 1), true);
  assert.equal(settleSelection('2', 0, 3), true);
  assert.equal(settleSelection('O', 2, 1), true);
  assert.equal(settleSelection('U', 1, 1), true);
  assert.equal(settleSelection('Y', 1, 0), false);
  assert.equal(settleSelection('N', 1, 0), true);
  assert.throws(() => settleSelection('Z', 0, 0));
});
