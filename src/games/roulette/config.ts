import { chips, type Chips } from '../../core/money/chips';

/**
 * Roulette européenne : un seul zéro, 37 cases.
 *
 * La version américaine (double zéro) existe, mais elle ajoute 2,7 points d'avantage à la maison.
 * La roue est donc simple, et son ordre de cases suit une roue réelle (alternance rouge/noir,
 * grosses et petites valeurs mélangées) pour que la série affichée en historique soit lisible.
 */

export const WHEEL_ORDER: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

export const RED_NUMBERS: readonly number[] = [
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
];

export const POCKET_COUNT = 37;
export const ZERO = 0;

export type BetKind =
  'straight' | 'red' | 'black' | 'even' | 'odd' | 'low' | 'high' | 'dozen' | 'column';

export interface BetSpec {
  readonly kind: BetKind;
  readonly label: string;
  /** Multiplicateur de gain net : 35 signifie « tu reçois 36 × ta mise ». */
  readonly net: number;
  /** Nombre de cases gagnantes sur 37. */
  readonly cover: number;
}

/** Toutes les chances simples paient 1:1, les douzaines et colonnes 2:1, le plein 35:1. */
export const BET_SPECS: Record<BetKind, BetSpec> = {
  straight: { kind: 'straight', label: 'Plein', net: 35, cover: 1 },
  red: { kind: 'red', label: 'Rouge', net: 1, cover: 18 },
  black: { kind: 'black', label: 'Noir', net: 1, cover: 18 },
  even: { kind: 'even', label: 'Pair', net: 1, cover: 18 },
  odd: { kind: 'odd', label: 'Impair', net: 1, cover: 18 },
  low: { kind: 'low', label: '1 – 18', net: 1, cover: 18 },
  high: { kind: 'high', label: '19 – 36', net: 1, cover: 18 },
  dozen: { kind: 'dozen', label: 'Douzaine', net: 2, cover: 12 },
  column: { kind: 'column', label: 'Colonne', net: 2, cover: 12 },
};

export interface PlacedBet {
  /** Clé stable de la case visée (« straight:17 », « dozen:2 », « red »). */
  readonly key: string;
  readonly kind: BetKind;
  /** Numéro visé pour un plein, douzaine 1-3, colonne 1-3 ; null pour les chances simples. */
  readonly value: number | null;
  readonly amount: Chips;
  readonly label: string;
}

export const ROULETTE = {
  id: 'roulette',
  name: 'La Roue Mirage',
  tagline: 'Roulette européenne, un seul zéro, toutes les chances simples.',
  minBet: chips(10),
  maxBet: chips(500),
  betSteps: [10, 25, 50, 100, 250, 500].map((value) => chips(value)),
} as const;

/** Libellé d'une case, pour le tapis et l'historique. */
export function pocketColor(pocket: number): 'red' | 'black' | 'zero' {
  if (pocket === ZERO) return 'zero';
  return RED_NUMBERS.includes(pocket) ? 'red' : 'black';
}
