import { BET_SPECS, POCKET_COUNT, type BetKind } from './config';

/**
 * Chances de la roulette, calculées depuis la structure du jeu.
 *
 * Toutes les mises de cette table ont exactement le même retour : la maison ne garde que le zéro.
 * C'est un bon exemple à montrer à un joueur — « la mise qui paie 35:1 n'est pas plus avare que
 * celle qui paie 1:1, elle est seulement plus rare ».
 */

export interface BetOdds {
  readonly kind: BetKind;
  readonly label: string;
  /** Cases gagnantes sur 37. */
  readonly cover: number;
  /** Probabilité de gagner, en %. */
  readonly chance: number;
  /** Paiement net affiché sur le tapis (« 35:1 »). */
  readonly payout: string;
  /** Retour au joueur de cette mise, en %. */
  readonly rtp: number;
}

export function oddsFor(kind: BetKind): BetOdds {
  const spec = BET_SPECS[kind];
  const chance = spec.cover / POCKET_COUNT;
  return {
    kind,
    label: spec.label,
    cover: spec.cover,
    chance: Math.round(chance * 10_000) / 100,
    payout: `${spec.net}:1`,
    rtp: Math.round(chance * (spec.net + 1) * 10_000) / 100,
  };
}

/** RTP de la table : identique pour chaque mise, arrondi à deux décimales. */
export function computeRouletteRtp(): number {
  return oddsFor('red').rtp;
}

/** Ce que la maison garde, en %. */
export function houseEdge(): number {
  return Math.round((1 - computeRouletteRtp() / 100) * 10_000) / 100;
}

/** Comparaison pédagogique avec la roulette américaine à double zéro. */
/** Ce que donnerait la même mise sur une roue à double zéro (38 cases). */
export function americanComparison(): { readonly rtp: number; readonly extraLoss: number } {
  const rtp = Math.round((36 / 38) * 100 * 100) / 100;
  const european = computeRouletteRtp();
  return { rtp, extraLoss: Math.round((european - rtp) * 100) / 100 };
}

export const ALL_BET_KINDS: readonly BetKind[] = [
  'straight',
  'red',
  'black',
  'even',
  'odd',
  'low',
  'high',
  'dozen',
  'column',
];
