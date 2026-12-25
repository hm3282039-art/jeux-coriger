import { chips, type Chips } from '../../core/money/chips';
import { RANKS, SUITS, type Card, type Rank, type Suit } from '../../core/cards/deck';

/**
 * Video poker — « Jacks or Better », table 9/6.
 *
 * Une main de cinq cartes, on en garde certaines, on tire les autres, la combinaison finale décide.
 * C'est le seul jeu de ce casino où la décision du joueur change le retour *et* où l'on peut
 * dénombrer exactement toutes les mains : 2 598 960 combinaisons de cinq cartes, c'est peu pour un
 * ordinateur et beaucoup pour un joueur. `odds.ts` les parcourt toutes.
 *
 * La paytable 9/6 est la plus généreuse des Jacks or Better courantes (full house 9, flush 6).
 * Une table 8/5 ou 6/5 rend 3 à 5 points de retour : l'écran « Info » affiche la paytable exacte
 * de la table, parce que c'est le seul moyen pour un joueur de savoir s'il est bien assis.
 */

export const VIDEO_POKER = {
  id: 'video-poker',
  name: 'Le Comptoir Poker',
  tagline: 'Jacks or Better 9/6, cinq cartes, un seul changement.',
  minBet: chips(10),
  maxBet: chips(250),
  betSteps: [10, 25, 50, 100, 250].map((value) => chips(value)),
} as const;

/** Mains payées, de la plus forte à la plus faible. */
export const HANDS = [
  'royal',
  'straight-flush',
  'four',
  'full',
  'flush',
  'straight',
  'three',
  'two-pair',
  'jacks',
  'none',
] as const;

export type HandName = (typeof HANDS)[number];

/** Multiplicateurs de la paytable 9/6, en unités de mise. */
export const PAYTABLE: Record<HandName, number> = {
  royal: 250,
  'straight-flush': 50,
  four: 25,
  full: 9,
  flush: 6,
  straight: 4,
  three: 3,
  'two-pair': 2,
  jacks: 1,
  none: 0,
};

export const HAND_LABEL: Record<HandName, string> = {
  royal: 'Quinte flush royale',
  'straight-flush': 'Quinte flush',
  four: 'Carré',
  full: 'Full',
  flush: 'Couleur',
  straight: 'Suite',
  three: 'Brelan',
  'two-pair': 'Double paire',
  jacks: 'Valets ou mieux',
  none: 'Perdu',
};

/** Pip de poker : as haut = 14, figures 11-13, cartes numérotées telles quelles. */
export function pokerPip(rank: Rank): number {
  // Switch exhaustif : si un rang est ajouté à `RANKS`, la compilation refuse ce fichier.
  switch (rank) {
    case 'A':
      return 14;
    case 'K':
      return 13;
    case 'Q':
      return 12;
    case 'J':
      return 11;
    case '10':
    case '9':
    case '8':
    case '7':
    case '6':
    case '5':
    case '4':
    case '3':
    case '2':
      return Number.parseInt(rank, 10);
  }
}

/** Paire de la plus haute valeur qui paye : valet, dame, roi, as. */
export function isHighPairPip(pip: number): boolean {
  return pip >= 11;
}

/** Les cartes dans l'ordre du pont (trefle, carreau, coeur, pique) — sert à l'énumération exacte. */
export function orderedDeck(): Card[] {
  const cards: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      cards.push({ id: `${suit}-${rank}`, rank, suit });
    }
  }
  return cards;
}

export const DECK_52: readonly Card[] = orderedDeck();
export const SUIT_ALL: readonly Suit[] = SUITS;
export const RANK_ALL: readonly Rank[] = RANKS;

/** Cinq cartes, une combinaison : le moteur n'a pas d'autre entrée. */
export interface HandResult {
  readonly name: HandName;
  readonly multiplier: number;
  readonly label: string;
}

export function payoffOf(name: HandName): Chips {
  return chips(PAYTABLE[name]);
}
