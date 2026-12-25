import { readAt } from '../../core/utils/guards';
import { type Card } from '../../core/cards/deck';
import { HAND_LABEL, PAYTABLE, type HandName, type HandResult, pokerPip } from './config';

/**
 * Évaluation d'une main de cinq cartes.
 *
 * Fonction pure et sans allocation inutile : elle est appelée 2,6 million de fois dans
 * `tests/video-poker-odds.test.ts`, donc son coût compte réellement. Elle renvoie toujours la
 * combinaison la plus forte (une quinte flush est aussi une couleur : c'est la quinte flush qui
 * paie), et ne connaît ni la paytable ni le joueur.
 */

/** Tri croissant des pips, petite copie de tableau (cinq éléments). */
function sortedPips(cards: readonly Card[]): number[] {
  return cards.map((card) => pokerPip(card.rank)).sort((a, b) => a - b);
}

export function isFlush(cards: readonly Card[]): boolean {
  const suit = readAt(cards, 0, 'main')?.suit;
  return cards.every((card) => card.suit === suit);
}

/** Suite : cinq pips qui se suivent, ou la roue A-2-3-4-5 (l'as compte aussi comme 1). */
export function isStraight(pips: readonly number[]): boolean {
  if (pips.length !== 5) return false;
  let consecutive = true;
  for (let i = 1; i < pips.length; i += 1) {
    if (readAt(pips, i, 'pips') !== readAt(pips, i - 1, 'pips') + 1) {
      consecutive = false;
      break;
    }
  }
  if (consecutive) return true;
  // Roue : A-2-3-4-5, triée [2,3,4,5,14].
  return (
    readAt(pips, 0, 'pips') === 2 &&
    readAt(pips, 1, 'pips') === 3 &&
    readAt(pips, 2, 'pips') === 4 &&
    readAt(pips, 3, 'pips') === 5 &&
    readAt(pips, 4, 'pips') === 14
  );
}

/** Fréquences des pips : [pip, nombre] uniquement pour les pips présents. */
export function pipCounts(pips: readonly number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const pip of pips) counts.set(pip, (counts.get(pip) ?? 0) + 1);
  return counts;
}

export function evaluate(cards: readonly Card[]): HandResult {
  if (cards.length !== 5) {
    throw new RangeError(`Une main de video poker compte cinq cartes, recu ${cards.length}.`);
  }

  const pips = sortedPips(cards);
  const flush = isFlush(cards);
  const straight = isStraight(pips);
  const counts = pipCounts(pips);
  const groups = [...counts.values()].sort((a, b) => b - a);
  const top = readAt(groups, 0, 'groupes') ?? 0;
  const second = readAt(groups, 1, 'groupes') ?? 0;
  const highPair = [...counts.entries()].some(([pip, n]) => n === 2 && pokerPipHigh(pip));

  let name: HandName = 'none';
  if (straight && flush) {
    name = readAt(pips, 0, 'pips') === 10 ? 'royal' : 'straight-flush';
  } else if (top === 4) name = 'four';
  else if (top === 3 && second === 2) name = 'full';
  else if (flush) name = 'flush';
  else if (straight) name = 'straight';
  else if (top === 3) name = 'three';
  else if (top === 2 && second === 2) name = 'two-pair';
  else if (highPair) name = 'jacks';

  return { name, multiplier: PAYTABLE[name], label: HAND_LABEL[name] };
}

/** Un as vaut 14 : les pips « hauts » qui ouvrent une paire payante sont 11 et plus. */
function pokerPipHigh(pip: number): boolean {
  return pip >= 11;
}

/** Combien de pips distincts (5 = tableau, 4 = une paire, 3 = brelan ou deux paires…). */
export function distinctPips(cards: readonly Card[]): number {
  return pipCounts(sortedPips(cards)).size;
}
