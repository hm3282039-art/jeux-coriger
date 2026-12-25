import { describe, expect, it } from 'vitest';
import { suggest } from '../src/games/blackjack/strategy';
import { MOVE_LABEL, moveSentence } from '../src/games/blackjack/strategy';
import type { Card, Rank } from '../src/games/blackjack/deck';

/**
 * Stratégie de base : les cas qui font débat sont écrites noir sur blanc.
 * Chaque attente correspond à une case publiée des tables de stratégie (S17, DAS autorisé).
 */

let n = 0;
const hand = (...ranks: Rank[]): Card[] =>
  ranks.map((rank) => ({ id: `s${(n += 1)}`, rank, suit: 'spade' }));
const up = (rank: Rank): Card => ({ id: 'up', rank, suit: 'heart' });
const ALL = { canDouble: true, canSplit: true };

describe('stratégie de base · paires', () => {
  it('sépare toujours les 8', () => {
    for (const dealer of ['2', '5', '8', '10', 'A'] as Rank[]) {
      expect(suggest(hand('8', '8'), up(dealer), ALL)).toBe('split');
    }
  });

  it('sépare les as contre tout sauf 10 et as', () => {
    expect(suggest(hand('A', 'A'), up('6'), ALL)).toBe('split');
    expect(suggest(hand('A', 'A'), up('9'), ALL)).toBe('split');
    expect(suggest(hand('A', 'A'), up('10'), ALL)).not.toBe('split');
    expect(suggest(hand('A', 'A'), up('A'), ALL)).not.toBe('split');
  });

  it('ne sépare jamais deux 10', () => {
    expect(suggest(hand('K', '10'), up('6'), ALL)).toBe('stand');
  });

  it('sépare les 9 contre 2-6, 8 et 9, reste contre 7, 10, as', () => {
    expect(suggest(hand('9', '9'), up('3'), ALL)).toBe('split');
    expect(suggest(hand('9', '9'), up('9'), ALL)).toBe('split');
    expect(suggest(hand('9', '9'), up('7'), ALL)).toBe('stand');
    expect(suggest(hand('9', '9'), up('10'), ALL)).toBe('stand');
  });

  it('traite 5-5 comme un 10 dur (double, jamais séparation)', () => {
    expect(suggest(hand('5', '5'), up('6'), ALL)).toBe('double');
  });

  it('retombe sur l’action par défaut quand la séparation est impossible', () => {
    expect(suggest(hand('8', '8'), up('6'), { canDouble: true, canSplit: false })).not.toBe(
      'split',
    );
  });
});

describe('stratégie de base · mains dures', () => {
  it('reste sur 17 et plus', () => {
    expect(suggest(hand('10', '7'), up('6'), ALL)).toBe('stand');
    expect(suggest(hand('10', 'K'), up('A'), ALL)).toBe('stand');
  });

  it('sur 13-16, reste contre 2-6 et tire sinon', () => {
    expect(suggest(hand('10', '6'), up('2'), ALL)).toBe('stand');
    expect(suggest(hand('10', '6'), up('6'), ALL)).toBe('stand');
    expect(suggest(hand('10', '6'), up('7'), ALL)).toBe('hit');
    expect(suggest(hand('10', '6'), up('A'), ALL)).toBe('hit');
  });

  it('sur 12, reste seulement contre 4-6', () => {
    expect(suggest(hand('7', '5'), up('3'), ALL)).toBe('hit');
    expect(suggest(hand('7', '5'), up('4'), ALL)).toBe('stand');
    expect(suggest(hand('7', '5'), up('6'), ALL)).toBe('stand');
    expect(suggest(hand('7', '5'), up('10'), ALL)).toBe('hit');
  });

  it('double 11 contre n’importe quoi', () => {
    for (const dealer of ['2', '6', '10', 'A'] as Rank[]) {
      expect(suggest(hand('6', '5'), up(dealer), ALL)).toBe('double');
    }
  });

  it('ne propose pas de double dès la troisième carte', () => {
    expect(suggest(hand('5', '3', '3'), up('6'), ALL)).toBe('hit');
  });
});

describe('stratégie de base · mains souples', () => {
  it('reste sur 19 et 20 soft', () => {
    expect(suggest(hand('A', '9'), up('6'), ALL)).toBe('stand');
    expect(suggest(hand('A', '8'), up('6'), ALL)).toBe('stand');
  });

  it('double 18 soft contre 3-6, reste contre 2, 7, 8', () => {
    expect(suggest(hand('A', '7'), up('4'), ALL)).toBe('double');
    expect(suggest(hand('A', '7'), up('2'), ALL)).toBe('stand');
    expect(suggest(hand('A', '7'), up('8'), ALL)).toBe('stand');
    expect(suggest(hand('A', '7'), up('9'), ALL)).toBe('hit');
  });

  it('replie sur « tirer » quand le double est interdit', () => {
    expect(suggest(hand('A', '7'), up('4'), { canDouble: false, canSplit: true })).toBe('stand');
    expect(suggest(hand('A', '6'), up('4'), { canDouble: false, canSplit: true })).toBe('hit');
  });
});

describe('coach · habillage', () => {
  it('traduit chaque coup en libellé de bouton', () => {
    expect(MOVE_LABEL.split).toBe('Séparer');
    expect(MOVE_LABEL.double).toBe('Doubler');
    expect(MOVE_LABEL.hit).toBe('Tirer');
    expect(MOVE_LABEL.stand).toBe('Rester');
  });

  it('formule une phrase lisible', () => {
    expect(moveSentence('stand', 20, 9)).toContain('reste');
    expect(moveSentence('hit', 15, 10)).toContain('tire');
  });
});
