import { readAt } from '../../core/utils/guards';
import type { Card } from '../../core/cards/deck';
import { DECK_52, HANDS, PAYTABLE, type HandName } from './config';
import { evaluate } from './hand';

/**
 * Comptage exact des mains distribuées.
 *
 * Il existe 2 598 960 mains de cinq cartes. C'est un chiffre qu'un ordinateur parcourt en une
 * seconde, donc cette table n'est pas une estimation : chaque nombre vient de l'énumération
 * complète. Elle sert d'ancrage aux tests (les fréquences d'une main de poker sont connues :
 * 5 108 couleurs, 3 744 fulls, 4 quintes flush royales) et de référence honnête à l'écran.
 *
 * Elle décrit la main **telle qu'elle tombe**, avant le changement de cartes. Le retour réel de la
 * table dépend de ce que le joueur garde : il est mesuré par simulation dans `simulate.ts`.
 */

export const TOTAL_FIVE_CARD_HANDS = 2_598_960;

export interface HandFrequency {
  readonly name: HandName;
  readonly count: number;
  /** Une chance sur `1 / chance`. */
  readonly chance: number;
  readonly multiplier: number;
  /** Contribution de cette main au retour, en %. */
  readonly contribution: number;
}

export interface DealtHandTable {
  readonly frequencies: readonly HandFrequency[];
  /** Retour d'une main distribuée sans jamais changer de carte, en %. */
  readonly rtpNoDraw: number;
  readonly total: number;
}

let cached: DealtHandTable | null = null;

/** Parcourt les C(52,5) combinaisons. Rappel : cinq boucles imbriquées, pas de tirage aléatoire. */
export function enumerateDealtHands(): DealtHandTable {
  if (cached !== null) return cached;

  const counts = new Map<HandName, number>();
  for (const name of HANDS) counts.set(name, 0);

  const deck = DECK_52;
  const n = deck.length;
  let total = 0;

  const hand: Card[] = [];

  for (let a = 0; a < n - 4; a += 1) {
    hand[0] = readAt(deck, a, 'pont');
    for (let b = a + 1; b < n - 3; b += 1) {
      hand[1] = readAt(deck, b, 'pont');
      for (let c = b + 1; c < n - 2; c += 1) {
        hand[2] = readAt(deck, c, 'pont');
        for (let d = c + 1; d < n - 1; d += 1) {
          hand[3] = readAt(deck, d, 'pont');
          for (let e = d + 1; e < n; e += 1) {
            hand[4] = readAt(deck, e, 'pont');
            const name = evaluate(hand).name;
            counts.set(name, (counts.get(name) ?? 0) + 1);
            total += 1;
          }
        }
      }
    }
  }

  const frequencies: HandFrequency[] = HANDS.map((name) => {
    const count = counts.get(name) ?? 0;
    const chance = count / total;
    return {
      name,
      count,
      chance: Math.round(chance * 100_000) / 100_000,
      multiplier: PAYTABLE[name],
      contribution: Math.round(chance * PAYTABLE[name] * 10_000) / 100,
    };
  });

  const rtpNoDraw = Math.round(frequencies.reduce((sum, f) => sum + f.contribution, 0) * 100) / 100;
  cached = { frequencies, rtpNoDraw, total };
  return cached;
}

/**
 * Table des mains distribuées, cette fois par formules fermées.
 *
 * Deux voies indépendantes pour le même résultat : `enumerateDealtHands` compte une par une les
 * 2 598 960 mains, `analyticHandTable` écrit les combinaisons classiques (4 × C(13,5) − 40 couleurs,
 * par exemple). Un test exige que les deux tombent exactement sur les mêmes effectifs — si une
 * formule ou l'évaluateur dérape, il le dit. La vue, elle, lit la version analytique : elle coûte
 * une microseconde au lieu de quatre secondes.
 */
export function analyticHandTable(): DealtHandTable {
  const total = TOTAL_FIVE_CARD_HANDS;
  const royal = 4;
  const straightFlush = 10 * 4 - royal;
  // Carré : 13 rangs (une seule façon de prendre les quatre couleurs), puis n'importe laquelle
  // des 48 autres cartes.
  const four = 13 * (52 - 4);
  const full = 13 * 4 * 12 * 6;
  const flush = 4 * binom(13, 5) - 10 * 4;
  const straight = 10 * Math.pow(4, 5) - 10 * 4;
  const three = 13 * 4 * binom(12, 2) * 16;
  const twoPair = binom(13, 2) * 6 * 6 * 44;
  const jacks = 4 * 6 * binom(12, 3) * 64;
  const paid: Record<HandName, number> = {
    royal,
    'straight-flush': straightFlush,
    four,
    full,
    flush,
    straight,
    three,
    'two-pair': twoPair,
    jacks,
    none: 0,
  };
  paid.none = total - Object.values(paid).reduce((sum, count) => sum + count, 0);

  const frequencies: HandFrequency[] = HANDS.map((name) => {
    const count = paid[name];
    const share = count / total;
    return {
      name,
      count,
      chance: Math.round(share * 100_000) / 100_000,
      multiplier: PAYTABLE[name],
      contribution: Math.round(share * PAYTABLE[name] * 10_000) / 100,
    };
  });

  const exact =
    Object.entries(paid).reduce(
      (sum, [name, count]) => sum + count * PAYTABLE[name as HandName],
      0,
    ) / total;

  return { frequencies, rtpNoDraw: Math.round(exact * 10_000) / 100, total };
}

/** Coefficient binomial, petit et exact sur les plages utilisées ici. */
function binom(n: number, k: number): number {
  let result = 1;
  for (let i = 1; i <= k; i += 1) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

/** Vrai quand la paytable affichée est bien celle de la table 9/6 (contrôle de cohérence). */
export function isNineSix(): boolean {
  return PAYTABLE.full === 9 && PAYTABLE.flush === 6 && PAYTABLE.royal === 250;
}

/** Comparaison pédagogique : ce que coûtent les paytables plus avares. */
export const PAYTABLE_VARIANTS: readonly {
  readonly label: string;
  readonly full: number;
  readonly flush: number;
}[] = [
  { label: '9/6 (cette table)', full: 9, flush: 6 },
  { label: '8/5', full: 8, flush: 5 },
  { label: '7/5', full: 7, flush: 5 },
  { label: '6/5', full: 6, flush: 5 },
];
