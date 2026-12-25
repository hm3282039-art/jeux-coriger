/**
 * Configuration de la machine à sous « Mirage Reels ».
 *
 * Tout est déclaratif : les rouleaux sont des listes de positions pondérées, la table de gains
 * associe à chaque symbole un multiplicateur triple et un multiplicateur paire. L'RTP réel de la
 * machine se déduit de ces deux structures (`odds.ts`) et est vérifié par test — modifier un
 * poids change le RTP, et le test `slots-odds` refuse une table hors de la bande 93–97 %.
 */

import { chips, type Chips } from '../../core/money/chips';

export type SymbolId = 'cherry' | 'lemon' | 'bell' | 'star' | 'diamond' | 'seven';

export interface SlotSymbol {
  readonly id: SymbolId;
  /** Glyphes affichés (les symboles sont dessinés en CSS, aucun asset externe). */
  readonly glyph: string;
  readonly name: string;
  /** Couleur d'ambiance de la tuile. */
  readonly tint: string;
}

export interface ReelStop {
  readonly symbol: SymbolId;
  /** Nombre de fois où la position apparaît sur la bande : c'est le poids du tirage. */
  readonly weight: number;
}

export interface PayEntry {
  readonly symbol: SymbolId;
  /** Multiplicateur appliqué à la mise pour trois symboles alignés. */
  readonly triple: number;
  /** Multiplicateur pour deux symboles alignés depuis le rouleau de gauche. */
  readonly pair: number;
}

export const SLOT_SYMBOLS: Record<SymbolId, SlotSymbol> = {
  cherry: { id: 'cherry', glyph: '\u{1F352}', name: 'Cerise', tint: '#e05260' },
  lemon: { id: 'lemon', glyph: '\u{1F34B}', name: 'Citron', tint: '#e5c145' },
  bell: { id: 'bell', glyph: '\u{1F514}', name: 'Cloche', tint: '#c8a24a' },
  star: { id: 'star', glyph: '\u{2B50}', name: 'Étoile', tint: '#f0d58a' },
  diamond: { id: 'diamond', glyph: '\u{1F48E}', name: 'Diamant', tint: '#7fd4e8' },
  seven: { id: 'seven', glyph: '\u{1F51F}', name: 'Sept sacré', tint: '#d4553f' },
};

export const SLOT_SYMBOL_ORDER: readonly SymbolId[] = [
  'cherry',
  'lemon',
  'bell',
  'star',
  'diamond',
  'seven',
];

/**
 * Bandes des trois rouleaux. Elles diffèrent volontairement (le rouleau du centre est plus
 * généreux en symboles moyens) : c'est ce qui donne une fréquence de gain réaliste.
 */
export const SLOT_STRIPS: readonly (readonly ReelStop[])[] = [
  [
    { symbol: 'cherry', weight: 16 },
    { symbol: 'lemon', weight: 10 },
    { symbol: 'bell', weight: 5 },
    { symbol: 'star', weight: 3 },
    { symbol: 'diamond', weight: 2 },
    { symbol: 'seven', weight: 1 },
  ],
  [
    { symbol: 'cherry', weight: 14 },
    { symbol: 'lemon', weight: 11 },
    { symbol: 'bell', weight: 6 },
    { symbol: 'star', weight: 3 },
    { symbol: 'diamond', weight: 2 },
    { symbol: 'seven', weight: 1 },
  ],
  [
    { symbol: 'cherry', weight: 17 },
    { symbol: 'lemon', weight: 9 },
    { symbol: 'bell', weight: 5 },
    { symbol: 'star', weight: 3 },
    { symbol: 'diamond', weight: 2 },
    { symbol: 'seven', weight: 1 },
  ],
] as const;

/** Table de gains. Les montants sont des multiplicateurs de mise, donc des entiers. */
export const SLOT_PAYTABLE: readonly PayEntry[] = [
  { symbol: 'cherry', triple: 3, pair: 1 },
  { symbol: 'lemon', triple: 10, pair: 2 },
  { symbol: 'bell', triple: 28, pair: 5 },
  { symbol: 'star', triple: 55, pair: 7 },
  { symbol: 'diamond', triple: 140, pair: 12 },
  { symbol: 'seven', triple: 450, pair: 20 },
];

export const SLOT_BET_STEPS: readonly Chips[] = [10, 25, 50, 100, 250, 500, 1000].map((value) =>
  chips(value),
);

export const SLOTS = {
  id: 'slots',
  name: 'Mirage Reels',
  tagline: 'Trois rouleaux, une ligne, six symboles.',
  reelCount: 3,
  betSteps: SLOT_BET_STEPS,
  minBet: chips(10),
  maxBet: chips(1000),
} as const;
