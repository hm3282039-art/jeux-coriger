import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEAGUES } from '../js/data/leagues.js';
import { createGame, seedMatchday, tick, ACTIVE_PER_LEAGUE, KEEP_FINISHED } from '../js/core/engine.js';

// Générateur pseudo-aléatoire déterministe (mulberry32) pour des tests reproductibles.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('chaque championnat garde le nombre de matchs actifs attendu', () => {
  const rng = seeded(42);
  const game = createGame();
  seedMatchday(game, rng);
  for (let i = 0; i < 300; i++) tick(game, rng);

  for (const league of LEAGUES) {
    const active = game.matches.filter((m) => m.leagueId === league.id && m.status !== 'finished');
    assert.equal(active.length, ACTIVE_PER_LEAGUE, `${league.name}`);
  }
});

test('aucun club ne joue deux matchs actifs en même temps', () => {
  const rng = seeded(7);
  const game = createGame();
  seedMatchday(game, rng);
  for (let i = 0; i < 200; i++) {
    tick(game, rng);
    const ids = game.matches.filter((m) => m.status !== 'finished').flatMap((m) => [m.home.id, m.away.id]);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('les matchs se terminent, avec un résultat égal au score final', () => {
  const rng = seeded(1234);
  const game = createGame();
  seedMatchday(game, rng);
  let finishedCount = 0;
  for (let i = 0; i < 200; i++) {
    const { finished, events } = tick(game, rng);
    for (const m of finished) {
      finishedCount++;
      assert.deepEqual(m.result, m.score);
      assert.ok(events.some((e) => e.type === 'end' && e.matchId === m.id));
    }
  }
  assert.ok(finishedCount > 0, 'au moins un match doit finir en 200 minutes');
  assert.ok(game.matches.filter((m) => m.status === 'finished').length <= KEEP_FINISHED);
});

test('les cotes restent finies et bornées pendant la simulation', () => {
  const rng = seeded(99);
  const game = createGame();
  seedMatchday(game, rng);
  for (let i = 0; i < 100; i++) {
    tick(game, rng);
    for (const m of game.matches) {
      if (m.status === 'finished') continue;
      for (const v of Object.values(m.odds)) assert.ok(Number.isFinite(v) && v >= 1.05 && v <= 50);
    }
  }
});
