import {
  CARDS_PER_DECK,
  RANKS,
  SUITS,
  type Card,
  type Rank,
  type Suit,
} from '../../src/core/cards/deck';

/**
 * Fabrique de cartes pour les tests.
 *
 * Écrire `{ id: 'spade-A', rank: 'A', suit: 'spade' }` dix fois par test fatigue, et une faute de
 * frappe dans l'`id` rend deux cartes identiques sans que personne ne s'en aperçoive. `card()`
 * dérive l'identifiant du couple rang/couleur, donc une main construite avec ne peut pas contenir
 * de doublon accidentel.
 */

export function card(rank: Rank, suit: Suit): Card {
  return { id: `${suit}-${rank}`, rank, suit };
}

/** Raccourcis de lecture : `card('A', S)` plutôt que `card('A', 'spade')`. */
export const S: Suit = 'spade';
export const H: Suit = 'heart';
export const D: Suit = 'diamond';
export const C: Suit = 'club';

export const ALL_RANKS: readonly Rank[] = RANKS;
export const ALL_SUITS: readonly Suit[] = SUITS;
export const DECK_SIZE = CARDS_PER_DECK;
