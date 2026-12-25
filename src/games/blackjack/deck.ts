import { shuffle, type RandomSource } from '../../core/rng/random-source';
import { readAt } from '../../core/utils/guards';
import { BJ_RULES } from './config';

/**
 * Cartes et sabot.
 *
 * Le sabot est un tableau plat, pré-mélangé. Une `CardId` est unique dans le sabot, donc la vue
 * peut l'utiliser comme clé DOM et animer chaque carte séparément.
 */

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

export function isRed(suit: Suit): boolean {
  return suit === 'heart' || suit === 'diamond';
}

/** Valeur brute d'une carte : l'as vaut 11 ici, l'ajustement dur fait dans `hand-value`. */
export function cardValue(rank: Rank): number {
  if (rank === 'A') return 11;
  if (rank === 'K' || rank === 'Q' || rank === 'J' || rank === '10') return 10;
  return Number.parseInt(rank, 10);
}

/** Contribution au compte Hi-Lo (système de comptage le plus simple, affiché dans le coach). */
export function hiLoValue(rank: Rank): -1 | 0 | 1 {
  const numeric = cardValue(rank);
  if (numeric >= 2 && numeric <= 6) return 1;
  if (numeric >= 7 && numeric <= 9) return 0;
  return -1;
}

/** Sabot complet, dans un ordre aléatoire déterminé par la source d'aléatoire fournie. */
export function buildShoe(rng: RandomSource, decks: number = BJ_RULES.decks): Card[] {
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

/** Nombre total de cartes d'un sabot de `decks` jeux. */
export function shoeCapacity(decks: number = BJ_RULES.decks): number {
  return decks * RANKS.length * SUITS.length;
}

/**
 * Sous ce seuil de cartes restantes, le sabot est réassorti.
 *
 * Le seuil se lit sur la capacité d'origine (`capacity`), jamais sur la longueur courante — sinon
 * il s'efface à mesure que le sabot se vide. Le plancher de 4 cartes garde la règle cohérente sur
 * les sabottrués des tests.
 */
export function shouldReplenish(shoeLength: number, capacity: number): boolean {
  return shoeLength < Math.max(4, Math.floor(capacity * BJ_RULES.reshuffleBelow));
}

/**
 * Carte à une position donnée, ou `null`.
 * Destiné aux vues : elles ne doivent jamais avoir à gérer un index hors plage.
 */
export function readCard(cards: readonly Card[], index: number): Card | null {
  return cards[index] ?? null;
}

/** Carte du dessus, sans logique de réassort (c'est le moteur qui décide). */
export function takeTop(shoe: readonly Card[]): { card: Card; shoe: Card[] } {
  if (shoe.length === 0) throw new RangeError('Sabot vide.');
  const card = readAt(shoe, 0, 'sabot');
  return { card, shoe: shoe.slice(1) };
}

/**
 * Compte Hi-Lo courant, déduit des cartes encore dans le sabot.
 *
 * Astuce structurelle : la composition complète d'un sabot (tous jeux confondus) a un compte Hi-Lo
 * nul (+20 pour les 2-6, -20 pour les 10 et les as). Le compte des cartes sorties est donc
 * exactement l'opposé du compte des cartes restantes : pas besoin d'historique des défausses.
 */
export function runningCount(shoe: readonly Card[], decks: number = BJ_RULES.decks): number {
  void decks;
  let remaining = 0;
  for (const card of shoe) remaining += hiLoValue(card.rank);
  return -remaining;
}

/** Vrai compte = compte courant / jeux restants dans le sabot. */
export function trueCount(shoe: readonly Card[], decks: number = BJ_RULES.decks): number {
  const decksRemaining = shoe.length / (RANKS.length * SUITS.length);
  if (decksRemaining <= 0) return 0;
  return Math.round((runningCount(shoe, decks) / decksRemaining) * 10) / 10;
}
