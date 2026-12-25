import { chips, type Chips } from '../../core/money/chips';
import type { RandomSource } from '../../core/rng/random-source';
import { BET_SPECS, POCKET_COUNT, RED_NUMBERS, ZERO, type BetKind, type PlacedBet } from './config';

/**
 * Moteur de la roulette.
 *
 * Fonctions pures : une boule tirée dans 37 cases, une mise qui gagne ou qui perd. La boule ne sait
 * rien du joueur, le tapis ne sait rien des probabilités — chaque côté a une seule responsabilité.
 *
 * Point de règle important : **la boule n'a pas de mémoire**. Le moteur expose `describeIndependence`
 * pour que l'interface puisse le dire au joueur, parce que le joueur, lui, va croire le contraire.
 */

export function spinPocket(rng: RandomSource): number {
  return rng.int(POCKET_COUNT);
}

export function isRed(pocket: number): boolean {
  return RED_NUMBERS.includes(pocket);
}

/** La mise `/key` est-elle gagnante sur cette case ? */
export function betWins(bet: PlacedBet, pocket: number): boolean {
  // Le plein se juge d'abord : le 0 est une case comme les autres quand on la vise.
  if (bet.kind === 'straight') return bet.value === pocket;
  // Ensuite le zéro emporte toutes les autres mises : c'est SA seule marge sur cette table.
  if (pocket === ZERO) return false;

  switch (bet.kind) {
    case 'red':
      return isRed(pocket);
    case 'black':
      return !isRed(pocket);
    case 'even':
      return pocket % 2 === 0;
    case 'odd':
      return pocket % 2 === 1;
    case 'low':
      return pocket <= 18;
    case 'high':
      return pocket >= 19;
    case 'dozen':
      return bet.value !== null && Math.ceil(pocket / 12) === bet.value;
    case 'column':
      return bet.value !== null && ((pocket - 1) % 3) + 1 === bet.value;
  }
}

/** Combien cette mise rapporte, mise incluse (0 si elle est perdante). */
export function betReturn(bet: PlacedBet, pocket: number): Chips {
  if (!betWins(bet, pocket)) return chips(0);
  return chips(Number(bet.amount) * (BET_SPECS[bet.kind].net + 1));
}

export interface SpinResult {
  readonly pocket: number;
  readonly totals: {
    readonly staked: Chips;
    readonly paid: Chips;
  };
  readonly lines: readonly { bet: PlacedBet; won: boolean; return: Chips }[];
}

export function settleBets(bets: readonly PlacedBet[], pocket: number): SpinResult {
  const lines = bets.map((bet) => ({
    bet,
    won: betWins(bet, pocket),
    return: betReturn(bet, pocket),
  }));
  const staked = chips(lines.reduce((sum, line) => sum + Number(line.bet.amount), 0));
  const paid = chips(lines.reduce((sum, line) => sum + Number(line.return), 0));

  return { pocket, totals: { staked, paid }, lines };
}

/** Clé de tapis : une seule pile de jetons par case visée. */
export function betKey(kind: BetKind, value: number | null = null): string {
  return value === null ? kind : `${kind}:${value}`;
}

/** Phrase pédagogique sur l'indépendance des tours. */
export function describeIndependence(history: readonly number[], pocket: number): string | null {
  if (history.length === 0) return null;
  const sameColour = history.slice(-6).filter((entry) => isRed(entry) === isRed(pocket)).length;

  if (sameColour >= 6 && history.length >= 6) {
    return `Six cases ${isRed(pocket) ? 'rouges' : 'noires'} de suite. La prochaine case a toujours 18 chances sur 37 : la roue n'a pas de mémoire.`;
  }
  return null;
}
