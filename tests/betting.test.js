import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createWallet, placeBet, settleFinishedMatch, refundMissing, summarize, BetError, STARTING_BALANCE,
} from '../js/core/betting.js';

const makeMatch = (id, odds, overrides = {}) => ({
  id,
  status: 'live',
  minute: 10,
  home: { name: `Home ${id}`, short: 'HOM' },
  away: { name: `Away ${id}`, short: 'AWY' },
  score: { home: 0, away: 0 },
  odds: { '1': 2.0, X: 3.0, '2': 4.0, O: 2.0, U: 1.8, Y: 1.9, N: 1.9, ...odds },
  ...overrides,
});

test('pari simple gagnant : mise déduite puis gain crédité', () => {
  const wallet = createWallet();
  const matches = [makeMatch('m1', {}, { score: { home: 2, away: 0 } })];
  placeBet(wallet, matches, [{ matchId: 'm1', selection: '1' }], 100, 1);
  assert.equal(wallet.balance, STARTING_BALANCE - 100);

  matches[0].status = 'finished';
  const closed = settleFinishedMatch(wallet, matches[0], 2);
  assert.equal(closed.length, 1);
  assert.equal(closed[0].status, 'won');
  assert.equal(wallet.balance, STARTING_BALANCE - 100 + 200);
});

test('pari simple perdu : pas de crédit', () => {
  const wallet = createWallet();
  const matches = [makeMatch('m1', {}, { score: { home: 0, away: 1 } })];
  placeBet(wallet, matches, [{ matchId: 'm1', selection: '1' }], 50);
  matches[0].status = 'finished';
  settleFinishedMatch(wallet, matches[0]);
  assert.equal(wallet.bets[0].status, 'lost');
  assert.equal(wallet.balance, STARTING_BALANCE - 50);
});

test('combiné : cote multipliée, gagné seulement si toutes les jambes gagnent', () => {
  const wallet = createWallet();
  const matches = [
    makeMatch('m1', {}, { score: { home: 1, away: 0 } }),
    makeMatch('m2', {}, { score: { home: 0, away: 0 } }),
  ];
  const bet = placeBet(wallet, matches, [
    { matchId: 'm1', selection: '1' }, // 2.0
    { matchId: 'm2', selection: 'U' }, // 1.8, 0-0 => gagne
  ], 10);
  assert.equal(bet.type, 'combo');
  assert.equal(bet.odds, 3.6);
  assert.equal(bet.potential, 36);

  matches[0].status = 'finished';
  settleFinishedMatch(wallet, matches[0]);
  assert.equal(bet.status, 'open', 'toujours ouvert tant que la 2e jambe est en cours');

  matches[1].status = 'finished';
  settleFinishedMatch(wallet, matches[1]);
  assert.equal(bet.status, 'won');
  assert.equal(wallet.balance, STARTING_BALANCE - 10 + 36);
});

test('combiné : une jambe perdue clôt le pari immédiatement', () => {
  const wallet = createWallet();
  const matches = [
    makeMatch('m1', {}, { score: { home: 0, away: 1 } }),
    makeMatch('m2'),
  ];
  const bet = placeBet(wallet, matches, [
    { matchId: 'm1', selection: '1' },
    { matchId: 'm2', selection: 'Y' },
  ], 20);
  matches[0].status = 'finished';
  settleFinishedMatch(wallet, matches[0]);
  assert.equal(bet.status, 'lost');
});

test('refus : solde insuffisant, mise invalide, match en double, match terminé', () => {
  const wallet = createWallet(100);
  const matches = [makeMatch('m1'), makeMatch('m2'), makeMatch('m3', {}, { status: 'finished' })];
  assert.throws(() => placeBet(wallet, matches, [{ matchId: 'm1', selection: '1' }], 500), BetError);
  assert.throws(() => placeBet(wallet, matches, [{ matchId: 'm1', selection: '1' }], 0), BetError);
  assert.throws(() => placeBet(wallet, matches, [{ matchId: 'm1', selection: '1' }], 2.5), BetError);
  assert.throws(() => placeBet(wallet, matches, [
    { matchId: 'm1', selection: '1' },
    { matchId: 'm1', selection: 'O' },
  ], 10), BetError);
  assert.throws(() => placeBet(wallet, matches, [{ matchId: 'm3', selection: '1' }], 10), BetError);
  assert.equal(wallet.bets.length, 0);
  assert.equal(wallet.balance, 100);
});

test('la cote est figée au moment du pari', () => {
  const wallet = createWallet();
  const matches = [makeMatch('m1')];
  const bet = placeBet(wallet, matches, [{ matchId: 'm1', selection: '1' }], 10);
  matches[0].odds['1'] = 9;
  assert.equal(bet.legs[0].odds, 2.0);
  assert.equal(bet.odds, 2.0);
});

test('remboursement si une jambe en attente n’a plus de match', () => {
  const wallet = createWallet();
  const matches = [makeMatch('m1')];
  placeBet(wallet, matches, [{ matchId: 'm1', selection: 'X' }], 40);
  const refunded = refundMissing(wallet, []);
  assert.equal(refunded.length, 1);
  assert.equal(wallet.balance, STARTING_BALANCE);
});

test('statistiques : bénéfice net et taux de réussite', () => {
  const wallet = createWallet();
  const matches = [makeMatch('m1', {}, { score: { home: 1, away: 0 } }), makeMatch('m2', {}, { score: { home: 0, away: 1 } })];
  placeBet(wallet, matches, [{ matchId: 'm1', selection: '1' }], 100); // gagnant : +100 net
  placeBet(wallet, matches, [{ matchId: 'm2', selection: '1' }], 50);  // perdant : -50
  matches.forEach((m) => { m.status = 'finished'; settleFinishedMatch(wallet, m); });
  const s = summarize(wallet);
  assert.equal(s.won, 1);
  assert.equal(s.lost, 1);
  assert.equal(s.winRate, 50);
  assert.equal(s.profit, 50);
});
