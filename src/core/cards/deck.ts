/**
 * Cartes à jouer : primitives partagées par toutes les tables.
 *
 * Le blackjack et le video poker tirent tous deux dans un jeu de 52 cartes. Plutôt que de dupliquer
 * la valeur des figures ou le mélange, le vocabulaire des cartes vit dans le `core` — une seule
 * implémentation de « l'as vaut 11 », donc un seul endroit où se tromper.
 */

import { shuffle, type RandomSource } from '../rng/random-source';
import { readAt } from '../utils/guards';

export const SUITS = ['spade', 'heart', 'diamond', 'club'] as const;
export type Suit = (typeof SUITS)[number];

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export type Rank = (typeof RANKS)[number];

export interface Card {
  readonly id: string;
  readonly rank: Rank;
  readonly suit: Suit;
}

export const SUIT_GLYPH: Record<Suit, string> = {
  spade: '\u2660',
  heart: '\u2665',
  diamond: '\u2666',
  club: '\u2663',
};

export const CARDS_PER_DECK = RANKS.length * SUITS.length;

export function isRed(suit: Suit): boolean {
  return suit === 'heart' || suit === 'diamond';
}

/** Valeur faciale : l'as vaut 11, les figures 10. L'ajustement dur (as à 1) est propre au blackjack. */
export function cardValue(rank: Rank): number {
  if (rank === 'A') return 11;
  if (rank === 'K' || rank === 'Q' || rank === 'J' || rank === '10') return 10;
  return Number.parseInt(rank, 10);
}

/** Rang dans la suite (A bas = 1, A haut = 14) : utile pour les quintes du poker. */
export function sequenceRanks(rank: Rank): readonly number[] {
  return rank === 'A' ? [1, 14] : [cardValue(rank)];
}

/** Contribution au compte Hi-Lo (2-6 : +1, 7-9 : 0, 10 et as : -1). */
export function hiLoValue(rank: Rank): -1 | 0 | 1 {
  const numeric = cardValue(rank);
  if (numeric >= 2 && numeric <= 6) return 1;
  if (numeric >= 7 && numeric <= 9) return 0;
  return -1;
}

/** Sabot de `decks` jeux, dans un ordre déterminé par la source aléatoire. */
export function buildDeck(rng: RandomSource, decks = 1): Card[] {
  const cards: Card[] = [];
  for (let deck = 0; deck < decks; deck += 1) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ id: `${deck}-${suit}-${rank}`, rank, suit });
      }
    }
  }
  return shuffle(cards, rng);
}

/** Carte à une position donnée, ou `null` — pour les vues, qui ne gèrent pas d'index hors plage. */
export function readCard(cards: readonly Card[], index: number): Card | null {
  return cards[index] ?? null;
}

/** Carte du dessus, sans mutation de l'entrée. */
export function takeTop(shoe: readonly Card[]): { card: Card; shoe: Card[] } {
  if (shoe.length === 0) throw new RangeError('Sabot vide.');
  const card = readAt(shoe, 0, 'sabot');
  return { card, shoe: shoe.slice(1) };
}
