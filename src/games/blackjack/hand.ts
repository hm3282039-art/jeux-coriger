import { readAt } from '../../core/utils/guards';
import { BJ_RULES } from './config';
import { cardValue, type Card } from './deck';

/**
 * Valeur d'une main et légalité des actions.
 *
 * Un as vaut 11 tant que ça ne fait pas sauter 21, sinon 1. Toute la subtilité du blackjack tient
 * dans ce downgrade, donc il vit dans une seule fonction testée.
 *
 * Point d'architecture : ce module ne connaît PAS la cagnotte. Il répond à « les règles le
 * permettent-elles ? », et le contrôleur ajoute « le solde le permet-il ? ».
 */

export interface HandValue {
  /** Total optimal (l'as déjà rétrogradé si nécessaire). */
  readonly total: number;
  /** Au moins un as compte pour 11 : la main peut être poussée sans risque immédiat. */
  readonly soft: boolean;
  readonly bust: boolean;
  /** Deux cartes, 21 : blackjack naturel (payé 3:2). */
  readonly blackjack: boolean;
}

export function handValue(cards: readonly Card[]): HandValue {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    total += cardValue(card.rank);
    if (card.rank === 'A') aces += 1;
  }

  // On repasse les as à 1 tant que le total dépasse 21.
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }

  return {
    total,
    soft: aces > 0,
    bust: total > 21,
    blackjack: cards.length === 2 && total === 21,
  };
}

/** Deux cartes de même valeur faciale (une figure compte comme un 10). */
export function isPair(cards: readonly Card[]): boolean {
  if (cards.length !== 2) return false;
  const first = readAt(cards, 0, 'main');
  const second = readAt(cards, 1, 'main');
  return cardValue(first.rank) === cardValue(second.rank);
}

export interface ActionAvailability {
  readonly canHit: boolean;
  readonly canStand: boolean;
  readonly canDouble: boolean;
  readonly canSplit: boolean;
}

export interface ActionContext {
  /** Nombre de mains déjà sur la table (la séparation a une limite). */
  readonly handsInPlay: number;
}

/** Ce que les règles autorisent sur cette main. */
export function availableActions(
  cards: readonly Card[],
  context: ActionContext,
): ActionAvailability {
  const value = handValue(cards);
  const twoCards = cards.length === 2;
  const open = !value.bust;

  return {
    canHit: open && value.total < 21,
    canStand: open || value.total === 21,
    canDouble: twoCards && open && BJ_RULES.doubleOnAnyTwo,
    canSplit: twoCards && isPair(cards) && open && context.handsInPlay < BJ_RULES.maxHands,
  };
}

/** Une main de deux as. */
export function isAcePair(cards: readonly Card[]): boolean {
  return (
    cards.length === 2 &&
    readAt(cards, 0, 'main').rank === 'A' &&
    readAt(cards, 1, 'main').rank === 'A'
  );
}

/**
 * Après une séparation d'as, une seule carte est distribuée : la main est aussitôt bouclée.
 *
 * Piège classique : le test porte sur la paire D'ORIGINE (as-as), pas sur les deux cartes
 * résultantes (as + 7 par exemple), qui ne forment plus une paire. Vérifier la main résultante
 * laisse les as séparés rejouer comme des mains ordinaires.
 */
export function closesAfterOneCard(originalCards: readonly Card[], fromSplit: boolean): boolean {
  return fromSplit && BJ_RULES.splitAcesGetOneCard && isAcePair(originalCards);
}
