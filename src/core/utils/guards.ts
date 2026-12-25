/**
 * Petit socle de validations partagées par le core et les moteurs de jeu.
 */

/** Erreur métier : une action interdite par les règles ou par l'état du jeu. */
export class GameActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameActionError';
  }
}

/** Erreur de cagnotte : solde insuffisant pour la mise demandée. */
export class InsufficientChipsError extends GameActionError {
  readonly requested: number;
  readonly available: number;

  constructor(requested: number, available: number) {
    super(`Mise de ${requested} jetons refusée : solde ${available}.`);
    this.name = 'InsufficientChipsError';
    this.requested = requested;
    this.available = available;
  }
}

/**
 * Lecture bornée d'un tableau.
 *
 * `tsconfig` impose `noUncheckedIndexedAccess`, donc `items[i]` vaut `T | undefined`.
 * Plutôt que de parsemer le code de `!` (interdits par le lint), on concentre l'assertion
 * dans ce garde-fou unique, qui jette une erreur explicite en cas de bug.
 */
export function readAt<T>(items: readonly T[], index: number, what: string): T {
  if (!Number.isInteger(index) || index < 0 || index >= items.length) {
    throw new RangeError(`${what} : index ${index} hors plage [0, ${items.length}[`);
  }
  return items[index] as T;
}

/** Entier naturel (>= 0) : utilisé pour toutes les mises. */
export function assertWholeChips(amount: number, label: string): void {
  if (!Number.isInteger(amount)) {
    throw new GameActionError(`${label} doit être un entier, reçu ${amount}.`);
  }
  if (amount < 0) {
    throw new GameActionError(`${label} doit être positif ou nul, reçu ${amount}.`);
  }
}

/** Clamped : borne inférieure inclus, supérieure exclue. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Vrai si `haystack` contient `needle`, sans lever sur un tableau `readonly`. */
export function oneOf<T>(needle: T, haystack: readonly T[]): boolean {
  return haystack.includes(needle);
}
