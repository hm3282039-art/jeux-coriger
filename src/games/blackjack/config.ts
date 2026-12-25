import { chips, type Chips } from '../../core/money/chips';

/**
 * Règles du blackjack.
 *
 * Chaque règle change l'avantage de la maison : on les garde toutes nommées et commentées, et la
 * page « Règles » de la table les affiche telles qu'elles sont appliquées (pas une version embellie).
 */
export interface BlackjackRules {
  /** Nombre de jeux dans le sabot. */
  readonly decks: number;
  /** Le croupier s'arrête sur 17 soft si vrai (règle « S17 », plus favorable au joueur). */
  readonly dealerStandsOnSoft17: boolean;
  /** Double possible sur n'importe quelles deux cartes. */
  readonly doubleOnAnyTwo: boolean;
  /** Double après séparation autorisé. */
  readonly doubleAfterSplit: boolean;
  /** Un as séparé ne reçoit qu'une seule carte (règle standard). */
  readonly splitAcesGetOneCard: boolean;
  /** Nombre maximum de mains après séparation. */
  readonly maxHands: number;
  /** Paiement du blackjack naturel, en multiple de la mise (3:2 => 1.5). */
  readonly blackjackMultiplier: number;
  /** Réassort du sabot sous cette pénétration (fraction du sabot restant). */
  readonly reshuffleBelow: number;
  readonly minBet: Chips;
  readonly maxBet: Chips;
  readonly betSteps: readonly Chips[];
}

export const BJ_RULES: BlackjackRules = {
  decks: 6,
  dealerStandsOnSoft17: true,
  doubleOnAnyTwo: true,
  doubleAfterSplit: true,
  splitAcesGetOneCard: true,
  maxHands: 2,
  blackjackMultiplier: 1.5,
  reshuffleBelow: 0.25,
  minBet: chips(10),
  maxBet: chips(500),
  betSteps: [10, 25, 50, 100, 250, 500].map((value) => chips(value)),
};

export const BLACKJACK = {
  id: 'blackjack',
  name: 'Table Noire',
  tagline: 'Blackjack 6 jeux, croupier planté sur 17 soft.',
} as const;

/** Un blackjack naturel paie 3:2 : on arrondit pour rester sur des jetons entiers. */
export function blackjackReturn(stake: Chips): Chips {
  return chips(Math.round(stake * (1 + BJ_RULES.blackjackMultiplier)));
}
