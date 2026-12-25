import { buildDeck, takeTop, type Card } from '../../core/cards/deck';
import type { RandomSource } from '../../core/rng/random-source';
import { GameActionError, readAt } from '../../core/utils/guards';
import { chips, type Chips } from '../../core/money/chips';
import { evaluate } from './hand';
import { type HandResult } from './config';

/**
 * Moteur du Comptoir Poker.
 *
 * Deux phases seulement : `deal` distribue cinq cartes, `draw` remplace celles qu'on lâche. Un
 * video poker réel pioche dans un jeu neuf à chaque main — c'est ce que fait ici `newShoe`, et
 * c'est ce qui rend le comptage de cartes impossible, donc la table ne propose pas de coach de
 * sabot, seulement un conseil de retenue.
 */

export type PokerPhase = 'betting' | 'drawing' | 'settled';

export interface PokerState {
  readonly phase: PokerPhase;
  readonly hand: readonly Card[];
  readonly held: readonly boolean[];
  readonly shoe: readonly Card[];
  readonly result: HandResult | null;
}

export function emptyState(): PokerState {
  return { phase: 'betting', hand: [], held: [], shoe: [], result: null };
}

export function newShoe(rng: RandomSource): Card[] {
  return buildDeck(rng, 1);
}

/** Distribue cinq cartes depuis un jeu neuf. */
export function deal(shoe: readonly Card[]): { state: PokerState; shoe: Card[] } {
  let rest = [...shoe];
  const hand: Card[] = [];
  for (let i = 0; i < 5; i += 1) {
    const { card, shoe: next } = takeTop(rest);
    hand.push(card);
    rest = next;
  }
  return {
    state: {
      phase: 'drawing',
      hand,
      held: hand.map(() => false),
      shoe: rest,
      result: null,
    },
    shoe: rest,
  };
}

export function toggleHold(state: PokerState, index: number): PokerState {
  if (state.phase !== 'drawing')
    throw new GameActionError("On ne choisit ses cartes qu'après la donne.");
  const held = state.held.map((value, i) => (i === index ? !value : value));
  return { ...state, held };
}

/** Remplace les cartes non gardées, et évalue la main finale. */
export function draw(state: PokerState): { state: PokerState; shoe: Card[] } {
  if (state.phase !== 'drawing') throw new GameActionError('Aucune main en cours.');
  if (state.hand.length !== 5) throw new GameActionError('Main incomplète.');

  let rest = [...state.shoe];
  const hand = state.hand.map((card, index) => {
    if (readAt(state.held, index, 'retenue') === true) return card;
    const { card: drawn, shoe } = takeTop(rest);
    rest = shoe;
    return drawn;
  });

  const result = evaluate(hand);
  return { state: { phase: 'settled', hand, held: state.held, shoe: rest, result }, shoe: rest };
}

/** Combien rapporte cette main pour une mise donnée (mise incluse dans le retour). */
export function payoutFor(result: HandResult, stake: Chips): Chips {
  return chips(Number(stake) * result.multiplier);
}

/** Toutes les cartes gardées : le joueur qui clique « tout garder » a droit à son nom. */
export function holdsEverything(held: readonly boolean[]): boolean {
  return held.length === 5 && held.every((value) => value);
}
