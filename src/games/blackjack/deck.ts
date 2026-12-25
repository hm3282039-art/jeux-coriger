import { buildDeck, hiLoValue, type Card, type Rank, type Suit } from '../../core/cards/deck';
import type { RandomSource } from '../../core/rng/random-source';
import { BJ_RULES } from './config';

/**
 * Sabot de blackjack.
 *
 * Les primitives de carte (valeur, couleur, mélange, distribution) vivent dans `core/cards` : cette
 * façade ne garde que ce qui est propre au blackjack, à savoir la **pénétration** du sabot et le
 * **comptage** Hi-Lo. Elle ré-exporte le vocabulaire des cartes pour ne pas casser les imports.
 */

export {
  CARDS_PER_DECK,
  RANKS,
  SUITS,
  SUIT_GLYPH,
  cardValue,
  isRed,
  readCard,
  takeTop,
  type Card,
  type Rank,
  type Suit,
} from '../../core/cards/deck';

export { hiLoValue };

/** Alias de lecture : au blackjack on parle de « sabot », pas de « jeu ». */
export function buildShoe(rng: RandomSource, decks: number = BJ_RULES.decks): Card[] {
  return buildDeck(rng, decks);
}

/** Nombre total de cartes d'un sabot de `decks` jeux. */
export function shoeCapacity(decks: number = BJ_RULES.decks): number {
  return decks * 52;
}

/**
 * Sous ce seuil de cartes restantes, le sabot est réassorti.
 *
 * Le seuil se lit sur la capacité d'origine (`capacity`), jamais sur la longueur courante — sinon il
 * s'efface à mesure que le sabot se vide. Le plancher de 4 cartes garde la règle cohérente sur les
 * sabots truqués des tests.
 */
export function shouldReplenish(shoeLength: number, capacity: number): boolean {
  return shoeLength < Math.max(4, Math.floor(capacity * BJ_RULES.reshuffleBelow));
}

/**
 * Compte Hi-Lo courant, déduit des cartes encore dans le sabot.
 *
 * Astuce structurelle : la composition complète d'un sabot a un compte Hi-Lo nul (+20 pour les 2-6,
 * -20 pour les 10 et les as). Le compte des cartes sorties est donc exactement l'opposé de celui des
 * cartes restantes : pas besoin d'historique des défausses.
 */
export function runningCount(shoe: readonly Card[], decks: number = BJ_RULES.decks): number {
  void decks;
  let remaining = 0;
  for (const card of shoe) remaining += hiLoValue(card.rank);
  return -remaining;
}

/** Vrai compte = compte courant / jeux restants dans le sabot. */
export function trueCount(shoe: readonly Card[], decks: number = BJ_RULES.decks): number {
  const decksRemaining = shoe.length / 52;
  if (decksRemaining <= 0) return 0;
  return Math.round((runningCount(shoe, decks) / decksRemaining) * 10) / 10;
}

export type { Suit as CardSuit, Rank as CardRank };
