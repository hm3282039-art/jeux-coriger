import { readAt } from '../../core/utils/guards';
import { sequenceRanks, type Card } from '../../core/cards/deck';
import { evaluate, pipCounts } from './hand';
import { pokerPip } from './config';

/**
 * Stratégie de retenue du Comptoir Poker.
 *
 * Elle suit l'ordre de priorité classique du Jacks or Better, en version allégée : pas de suite
 * intérieure à quatre cartes, pas de trois-assortis-connecteurs, aucun cas fin. Mesurée sur
 * 100 000 mains par graine, elle rend environ 85 % — contre un plafond d'environ 98 % pour la
 * même paytable jouée parfaitement (99,54 % avec le bonus royal de la mise maximale).
 *
 * L'écart est le vrai sujet du video poker : c'est un jeu où la table ne cache rien, mais où le
 * joueur doit savoir. Le moteur d'à côté (`coach`) montre donc la décision recommandée, exactement
 * comme le coach du blackjack, et la vue affiche les deux chiffres — mesuré et plafond — sans
 * jamais les confondre.
 */

/** Types de retenue, du plus prioritaire au moins prioritaire. */
export type HoldReason =
  | 'main-payante'
  | 'quatre-royale'
  | 'quatre-couleur'
  | 'quatre-suite'
  | 'trois-royale'
  | 'paire'
  | 'deux-hausses-assorties'
  | 'deux-hausses'
  | 'une-hausse'
  | 'rien';

export interface HoldAdvice {
  readonly keep: readonly boolean[];
  readonly reason: HoldReason;
  /** Phrase courte, affichée dans le coach. */
  readonly sentence: string;
}

/** Quatre couleurs, dans l'ordre du pont : sert à chercher les tirages à couleur. */
const suits = ['spade', 'heart', 'diamond', 'club'] as const;

export function advise(cards: readonly Card[]): HoldAdvice {
  const rules: readonly { reason: HoldReason; pick: () => number[] | null; sentence: string }[] = [
    {
      reason: 'main-payante',
      pick: () => (evaluate(cards).name === 'none' ? null : [0, 1, 2, 3, 4]),
      sentence: 'Garde tout : ta main paie déjà.',
    },
    {
      reason: 'quatre-royale',
      pick: () =>
        bestOf(
          suits.map((suit) => indexes(cards, (c) => c.suit === suit && pokerPip(c.rank) >= 10)),
          4,
        ),
      sentence: 'Quatre cartes vers la royale : lâche la cinquième.',
    },
    {
      reason: 'quatre-couleur',
      pick: () =>
        bestOf(
          suits.map((suit) => indexes(cards, (c) => c.suit === suit)),
          4,
        ),
      sentence: 'Quatre cartes de la même couleur : la cinquième gâche la couleur.',
    },
    {
      reason: 'quatre-suite',
      pick: () => fourToRun(cards),
      sentence: 'Quatre cartes qui se suivent : la suite est ouverte.',
    },
    {
      reason: 'trois-royale',
      pick: () =>
        bestOf(
          suits.map((suit) => indexes(cards, (c) => c.suit === suit && pokerPip(c.rank) >= 10)),
          3,
        ),
      sentence: 'Trois cartes hautes assorties : la royale reste possible.',
    },
    {
      reason: 'paire',
      pick: () => keepPair(cards),
      sentence: 'Garde la paire, change les trois autres.',
    },
    {
      reason: 'deux-hausses-assorties',
      pick: () => twoSuitedHigh(cards),
      sentence: 'Deux hautes assorties : royale ou couleur en vue.',
    },
    {
      reason: 'deux-hausses',
      pick: () => firstN(highIndexes(cards), 2),
      sentence: 'Deux cartes hautes : au moins une paire de valets.',
    },
    {
      reason: 'une-hausse',
      pick: () => firstN(highIndexes(cards), 1),
      sentence: 'Une seule haute à garder.',
    },
  ];

  for (const rule of rules) {
    const picked = rule.pick();
    if (picked !== null && picked.length > 0) {
      return { keep: mask(cards, picked), reason: rule.reason, sentence: rule.sentence };
    }
  }

  return {
    keep: cards.map(() => false),
    reason: 'rien',
    sentence: 'Rien à garder : change les cinq cartes.',
  };
}

/** Version plate pour les moteurs de simulation. */
export function suggestHold(cards: readonly Card[]): readonly boolean[] {
  return advise(cards).keep;
}

/** Deux cartes hautes de même couleur : le meilleur tirage sans paire ni couleur quatrième. */
function twoSuitedHigh(cards: readonly Card[]): number[] | null {
  const high = highIndexes(cards);
  for (let i = 0; i < high.length - 1; i += 1) {
    for (let j = i + 1; j < high.length; j += 1) {
      const first = readAt(high, i, 'hautes');
      const second = readAt(high, j, 'hautes');
      if (at(cards, first).suit === at(cards, second).suit) {
        return [first, second];
      }
    }
  }
  return null;
}

function indexes(cards: readonly Card[], predicate: (card: Card) => boolean): number[] {
  return cards.flatMap((card, index) => (predicate(card) ? [index] : []));
}

function highIndexes(cards: readonly Card[]): number[] {
  return indexes(cards, (card) => pokerPip(card.rank) >= 11);
}

/** Le meilleur groupe atteignant au moins `size` cartes, tronqué à `size`. */
function bestOf(groups: readonly number[][], size: number): number[] | null {
  for (const group of [...groups].sort((a, b) => b.length - a.length)) {
    if (group.length >= size) return group.slice(0, size);
  }
  return null;
}

function firstN(group: readonly number[], n: number): number[] | null {
  return group.length >= n ? group.slice(0, n) : null;
}

/** Indices des cartes du groupe le plus nombreux (paire, brelan). */
function keepPair(cards: readonly Card[]): number[] | null {
  const pips = cards.map((card) => pokerPip(card.rank));
  const best = [...pipCounts(pips).entries()].sort((a, b) => b[1] - a[1])[0];
  if (best === undefined || best[1] < 2) return null;
  return indexes(cards, (card) => pokerPip(card.rank) === best[0]);
}

/** Quatre cartes formant une suite ouverte, non assorties (sinon la couleur prime). */
function fourToRun(cards: readonly Card[]): number[] | null {
  for (let skip = 0; skip < 5; skip += 1) {
    const group = [0, 1, 2, 3, 4].filter((index) => index !== skip);
    if (
      hasRun(
        group.flatMap((index) => [...sequenceRanks(at(cards, index).rank)]),
        4,
      ) &&
      !sameSuit(cards, group)
    ) {
      return group;
    }
  }
  return null;
}

function sameSuit(cards: readonly Card[], group: readonly number[]): boolean {
  const first = at(cards, group[0] ?? 0).suit;
  return group.every((index) => at(cards, index).suit === first);
}

function at(cards: readonly Card[], index: number): Card {
  const card = cards[index];
  if (card === undefined) throw new RangeError(`Indice de carte hors main : ${index}`);
  return card;
}

function hasRun(flat: readonly number[], length: number): boolean {
  const sorted = [...new Set(flat)].sort((a, b) => a - b);
  for (let i = 0; i + length - 1 < sorted.length; i += 1) {
    let ok = true;
    for (let k = 1; k < length; k += 1) {
      if (sorted[i + k] !== (sorted[i] ?? 0) + k) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function mask(cards: readonly Card[], keep: readonly number[]): boolean[] {
  return cards.map((_, index) => keep.includes(index));
}
