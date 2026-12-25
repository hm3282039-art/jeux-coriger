import { PROGRESSION } from '../../config';
import { chips, type Chips } from '../money/chips';

export interface LevelInfo {
  readonly level: number;
  readonly title: string;
  /** Jetons misés dans le niveau courant. */
  readonly intoLevel: Chips;
  /** Jetons misés requis pour finir ce niveau. */
  readonly levelSpan: Chips;
  /** 0 → 1, progression vers le niveau suivant. */
  readonly ratio: number;
}

/**
 * Progression cosmétique.
 *
 * Le niveau monte avec le volume de jetons misés (pas avec les gains) : c'est un compteur
 * d'engagement, pas une prime au joueur. Aucun palier ne débloque de contenu payant — il n'y a
 * rien à payer ici.
 */
export function levelFrom(totalWagered: Chips): LevelInfo {
  const per = chips(PROGRESSION.chipsPerLevel);
  const level = Math.floor(totalWagered / per) + 1;
  const intoLevel = chips(totalWagered % per);
  const titles = PROGRESSION.titles;
  const index = Math.min(level - 1, titles.length - 1);
  return {
    level,
    title: titles[index] ?? titles[titles.length - 1] ?? 'Légende du Mirage',
    intoLevel,
    levelSpan: per,
    ratio: intoLevel / per,
  };
}
