import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEAGUES } from '../js/data/leagues.js';
import {
  createGame, seedMatchday, tick, createMatch, gameMinuteAt,
  ACTIVE_PER_LEAGUE, KEEP_FINISHED, MINUTE_MS,
} from '../js/core/engine.js';

// Générateur pseudo-aléatoire déterministe (mulberry32)
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const T0 = Date.UTC(2026, 11, 26, 20, 0, 0);

test('minute de jeu : temps réel 1:1, pause de 15 minutes à la mi-temps', () => {
  assert.equal(gameMinuteAt(0), 0);
  assert.equal(gameMinuteAt(30), 30);
  assert.equal(gameMinuteAt(45), 45);   // début de la pause
  assert.equal(gameMinuteAt(59), 45);   // toujours la pause
  assert.equal(gameMinuteAt(61), 46);   // reprise
  assert.equal(gameMinuteAt(105), 90);  // fin du match
  assert.equal(gameMinuteAt(200), 90);
});

test('un match en cours est à la bonne minute et en pause à la mi-temps', () => {
  const rng = seeded(3);
  const game = createGame();
  const m = createMatch(game, LEAGUES[0], rng, 'live', T0 - 50 * MINUTE_MS);
  game.matches.push(m);
  tick(game, T0, rng);
  assert.equal(m.minute, 45);
  assert.equal(m.status, 'half');
  assert.ok(m.events.some((e) => e.type === 'half'));
});

test('chaque championnat garde le nombre de matchs actifs attendu', () => {
  const rng = seeded(42);
  const game = createGame();
  seedMatchday(game, T0, rng);
  for (let t = T0; t <= T0 + 240 * MINUTE_MS; t += 30 * MINUTE_MS) {
    tick(game, t, rng);
    for (const league of LEAGUES) {
      const active = game.matches.filter((m) => m.leagueId === league.id && m.status !== 'finished');
      assert.equal(active.length, ACTIVE_PER_LEAGUE, league.name);
    }
  }
});

test("aucun club ne joue deux matchs actifs en même temps", () => {
  const rng = seeded(7);
  const game = createGame();
  seedMatchday(game, T0, rng);
  for (let t = T0; t <= T0 + 200 * MINUTE_MS; t += 5 * MINUTE_MS) {
    tick(game, t, rng);
    const ids = game.matches.filter((m) => m.status !== 'finished').flatMap((m) => [m.home.id, m.away.id]);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('les matchs se terminent après 105 minutes réelles, avec le score final', () => {
  const rng = seeded(1234);
  const game = createGame();
  seedMatchday(game, T0, rng);
  tick(game, T0 + 60 * MINUTE_MS, rng);
  const { finished, events } = tick(game, T0 + 120 * MINUTE_MS, rng);
  assert.ok(finished.length > 0, 'au moins un match doit finir');
  for (const m of finished) {
    assert.deepEqual(m.result, m.score);
    assert.ok(events.some((e) => e.type === 'end' && e.matchId === m.id));
  }
  assert.ok(game.matches.filter((m) => m.status === 'finished').length <= KEEP_FINISHED);
});

test('un match à venir commence à son heure et émet un coup d’envoi', () => {
  const rng = seeded(5);
  const game = createGame();
  const m = createMatch(game, LEAGUES[1], rng, 'scheduled', T0 + 3 * MINUTE_MS);
  game.matches.push(m);
  assert.equal(tick(game, T0, rng).events.length, 0);
  assert.equal(m.status, 'scheduled');
  const { events } = tick(game, T0 + 3 * MINUTE_MS, rng);
  assert.equal(m.status, 'live');
  assert.ok(events.some((e) => e.type === 'kickoff'));
});

test('les cotes restent finies et bornées pendant la simulation', () => {
  const rng = seeded(99);
  const game = createGame();
  seedMatchday(game, T0, rng);
  for (let t = T0; t <= T0 + 100 * MINUTE_MS; t += MINUTE_MS) {
    tick(game, t, rng);
    for (const m of game.matches) {
      if (m.status === 'finished') continue;
      for (const v of Object.values(m.odds)) assert.ok(Number.isFinite(v) && v >= 1.05 && v <= 50);
    }
  }
});
