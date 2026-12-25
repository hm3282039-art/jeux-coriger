import { cardValue, type Card } from './deck';
import { handValue, isPair } from './hand';
import { readAt } from '../../core/utils/guards';

/**
 * Conseil de stratégie de base (croupier planté sur 17 soft, re-double autorisé).
 *
 * Le bouton « Coach » de la table n'invente rien : il applique la stratégie de base classique,
 * celle qui réduit l'avantage de la maison autour de 0,5 %. Elle est là pour apprendre le jeu,
 * pas pour promettre un gain.
 *
 * Structure : trois tables, dans l'ordre où un joueur entraîné les consulte — paires, souples,
 * dures. Si le double ou la séparation sont impossibles (règle, solde, déjà 3 cartes), on retombe
 * sur l'action suivante du même tableau.
 */

export type Move = 'split' | 'double' | 'hit' | 'stand';

export interface MoveContext {
  readonly canDouble: boolean;
  readonly canSplit: boolean;
}

/** Paire (valeur faciale) -> valeurs du croupier où la séparation est recommandée. */
const SPLIT_TABLE: Record<number, readonly number[]> = {
  11: [2, 3, 4, 5, 6, 7, 8, 9], // as-as
  10: [], // 10-10 : jamais
  9: [2, 3, 4, 5, 6, 8, 9],
  8: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11], // 8-8 : toujours
  7: [2, 3, 4, 5, 6, 7],
  6: [2, 3, 4, 5, 6],
  5: [], // 5-5 se joue comme un 10 dur
  4: [5, 6],
  3: [2, 3, 4, 5, 6, 7],
  2: [2, 3, 4, 5, 6, 7],
};

export function suggest(cards: readonly Card[], up: Card, context: MoveContext): Move {
  const dealer = cardValue(up.rank);
  const value = handValue(cards);
  const opening = cards.length === 2;
  // Le double n'existe qu'en début de main : on ne demande pas à l'appelant de s'en souvenir.
  const gated: MoveContext = {
    canDouble: context.canDouble && opening,
    canSplit: context.canSplit && opening,
  };

  if (opening && isPair(cards) && context.canSplit) {
    const face = cardValue(readAt(cards, 0, 'main').rank);
    if ((SPLIT_TABLE[face] ?? []).includes(dealer)) return 'split';
    if (face === 10) return 'stand';
  }

  // Un as séparé non séparable, ou une main de plus de deux cartes : tables souples/dures.
  if (value.soft && opening) return suggestSoft(value.total, dealer, gated);
  return suggestHard(value.total, dealer, gated);
}

function suggestSoft(total: number, dealer: number, context: MoveContext): Move {
  if (total >= 19) return 'stand';
  if (total === 18) {
    if (dealer >= 3 && dealer <= 6) return orFallback('double', 'stand', context);
    return dealer <= 8 ? 'stand' : 'hit';
  }
  if (total === 17) return orFallback('double', 'hit', context);
  if (total >= 15) return dealer >= 4 && dealer <= 6 ? orFallback('double', 'hit', context) : 'hit';
  return dealer >= 5 && dealer <= 6 ? orFallback('double', 'hit', context) : 'hit';
}

function suggestHard(total: number, dealer: number, context: MoveContext): Move {
  if (total >= 17) return 'stand';
  if (total >= 13) return dealer <= 6 ? 'stand' : 'hit';
  if (total === 12) return dealer >= 4 && dealer <= 6 ? 'stand' : 'hit';
  if (total === 11) return orFallback('double', 'hit', context);
  if (total === 10) return dealer <= 9 ? orFallback('double', 'hit', context) : 'hit';
  if (total === 9) return dealer >= 3 && dealer <= 6 ? orFallback('double', 'hit', context) : 'hit';
  return 'hit';
}

/** Le double exige deux cartes et un solde : sinon, deuxième meilleure action. */
function orFallback(best: Move, fallback: Move, context: MoveContext): Move {
  return best === 'double' && !context.canDouble ? fallback : best;
}

export const MOVE_LABEL: Record<Move, string> = {
  split: 'Séparer',
  double: 'Doubler',
  hit: 'Tirer',
  stand: 'Rester',
};

/** Phrase courte lue dans le bandeau du coach. */
export function moveSentence(move: Move, total: number, dealer: number): string {
  switch (move) {
    case 'split':
      return `Paire : sépare contre ${dealer}.`;
    case 'double':
      return `Total ${total} : double contre ${dealer}.`;
    case 'hit':
      return `Total ${total} : tire encore, le croupier montre ${dealer}.`;
    case 'stand':
      return `Total ${total} : reste, le croupier montre ${dealer}.`;
  }
}
