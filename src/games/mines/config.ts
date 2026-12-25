import { chips, type Chips } from '../../core/money/chips';

/**
 * Mines — le mini-jeu dont le retour ne dépend pas de ton habileté, seulement de ton appétit.
 *
 * Une grille de 25 cases, `mines` bombes placées au hasard. Chaque case sûre uncoverée fait monter
 * le multiplicateur ; cliquer sur une bombe solde la mise. On peut encaisser à tout moment.
 *
 * Le multiplicateur de chaque palier est **calculé depuis la probabilité exacte d'y survivre**,
 * moins une marge fixe de 1 %. C'est la seule table du casino dont le RTP est exactement égal à
 * 99 % quel que soit le nombre de bombes ou le moment où l'on encaisse — et c'est précisément la
 * démonstration qu'on veut montrer au joueur : sur un jeu à probabilités connues, aucune « astuce »
 * ne change l'espérance.
 */

export const MINES = {
  id: 'mines',
  name: 'Champ de Mines',
  tagline: '25 cases, tes bombes, ton rythme. Le retour est exactement 99 %.',
  minBet: chips(10),
  maxBet: chips(500),
  betSteps: [10, 25, 50, 100, 250, 500].map((value) => chips(value)),
  tiles: 25,
  mineOptions: [1, 3, 5, 10, 15, 24],
  /** Part de l'espérance gardée par la maison, en fraction. */
  houseEdge: 0.01,
} as const;

export const GRID_SIDE = 5;

/**
 * Probabilité de survivre à `picks` cases sûres avec `mines` bombes sur 25 cases.
 *
 * Au-delà des cases réellement sûres, la probabilité est nulle : personne ne retourne 2 cases avec
 * 24 bombes sur 25. Le multiplicateur suit le même plafond, pour que la table n'affiche jamais un
 * palier que le plateau ne peut pas payer.
 */
export function survivalChance(mines: number, picks: number): number {
  if (picks > MINES.tiles - mines) return 0;
  if (picks === 0) return 1;
  let chance = 1;
  for (let i = 0; i < picks; i += 1) {
    chance *= (MINES.tiles - mines - i) / (MINES.tiles - i);
  }
  return chance;
}

/** Multiplicateur proposé au palier `picks` (retour total, mise incluse), arrondi à 4 décimales. */
export function multiplierFor(mines: number, picks: number): number {
  if (picks === 0) return 1;
  if (picks > MINES.tiles - mines) return multiplierFor(mines, MINES.tiles - mines);
  const fair = 1 / survivalChance(mines, picks);
  return Math.floor(fair * (1 - MINES.houseEdge) * 10_000) / 10_000;
}

/**
 * Retour théorique réel d'un palier : `multiplicateur × probabilité d'y arriver`.
 *
 * L'arrondi à la baisse du multiplicateur rend ce chiffre légèrement inférieur à 99 %. L'écran
 * d'information affiche celui-ci, pas le 99 % nominal — sinon on vendrait un arrondi comme un gain.
 */
export function exactRtp(mines: number, picks: number): number {
  if (picks === 0) return 100;
  return Math.round(multiplierFor(mines, picks) * survivalChance(mines, picks) * 10_000) / 100;
}

export function labelFor(picks: number): string {
  if (picks === 0) return 'Départ';
  return `${picks} case${picks > 1 ? 's' : ''} ${picks > 1 ? 'sûres' : 'sûre'}`;
}

export function cashoutValue(stake: Chips, mines: number, picks: number): Chips {
  return chips(Math.floor(Number(stake) * multiplierFor(mines, picks)));
}
