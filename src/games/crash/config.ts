import { chips, type Chips } from '../../core/money/chips';

/**
 * L'Aviateur — réglages et loi publique.
 *
 * Ce fichier énonce la règle du jeu sous une forme lisible par le joueur, pas seulement par le
 * moteur : `survivalAt` est la formule que la vue affiche à côté du palier. Une table de crash
 * classique cache sa loi ; ici elle est écrite en clair, parce que la transparence est le sujet.
 */

export const CRASH = {
  id: 'crash',
  name: 'L’Aviateur',
  tagline: 'Le multiplicateur grimpe, la chute est déjà tirée. Loi publique.',
  minBet: chips(10),
  maxBet: chips(500),
  betSteps: [10, 25, 50, 100, 250, 500].map((value) => chips(value)),
  /** Marge de la maison : 1 % de l'espérance de chaque palier. */
  houseEdge: 0.01,
  /** Le moteur coupe la loi ici : un vol de 4 000 × n'est pas jouable. */
  ceiling: 200,
} as const;

/** Paliers proposés par la table. Choisis à la main, ou laisse le retrait automatique les viser. */
export const TARGETS: readonly number[] = [1.2, 1.5, 2, 3, 5, 10];

export interface CrashRound {
  /** Multiplicateur de chute, fixé à la mise. */
  readonly crashPoint: number;
  readonly startedAt: number;
  readonly stake: Chips;
}

/**
 * Probabilité que le vol atteigne strictement plus que `x`.
 *
 * Loi standard : `P(crash > x) = (1 - marge) / x`, plafonnée par `ceiling`, avec une part de
 * coupures instantanées à 1,00 ×. C'est elle qui rend l'espérance plate à 99 % : le produit
 * `x × 0,99/x` ne dépend pas de x.
 */
export function survivalAt(x: number): number {
  if (x <= 1) return 1;
  if (x > CRASH.ceiling) return 0;
  return (1 - CRASH.houseEdge) / x;
}

/**
 * Espérance de retour d'un palier, en %.
 *
 * Elle doit tomber à 99 % pour n'importe quel x : c'est tout le sujet de cette table. Le retrait
 * automatique à 1,50 × n'est ni plus ni moins rentable qu'à 50 ×, seule la variance change.
 * L'arrondi du tirage à deux décimales (et le plafond à 200 ×) retire quelques centièmes : les
 * tests les mesurent, la vue les affiche.
 */
export function expectedReturnFor(x: number): number {
  if (x > CRASH.ceiling) return 0;
  return Math.round(x * survivalAt(x) * 10_000) / 100;
}

/** Le multiplicateur affiché à `elapsed` secondes de vol. */
export function multiplierAt(elapsed: number): number {
  return Math.exp(0.22 * Math.max(0, elapsed));
}

/** Paliers atteints à un instant donné : la vue les affiche en graduations. */
export function multiplierSeries(elapsed: number): number {
  return Math.min(CRASH.ceiling, Math.round(multiplierAt(elapsed) * 100) / 100);
}

/** Durée prévisible d'un vol jusqu'à `x`, pour calibrer l'animation. */
export function flightDuration(x: number): number {
  return (Math.log(Math.max(x, 1)) / 0.22) * 1000;
}

/** Grille pédagogique de la table : palier, chance, espérance. */
export function targetTable(): readonly { x: number; chance: number; expectation: number }[] {
  return [1.2, 1.5, 2, 3, 5, 10, 25, 100].map((x) => ({
    x,
    chance: Math.round(survivalAt(x) * 10_000) / 100,
    expectation: expectedReturnFor(x),
  }));
}
