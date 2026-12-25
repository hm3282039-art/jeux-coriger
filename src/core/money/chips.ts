/**
 * Tous les montants du jeu sont des entiers.
 *
 * `Chips` est un type nominatif : on ne peut pas confondre un solde, une mise et un indice de
 * rouleau, et le compilateur refuse de passer un `number` brut là où des jetons sont attendus.
 * Les seules portes d'entrée sont {@link chips} et {@link toChips}.
 */

declare const brand: unique symbol;

export type Chips = number & { readonly [brand]: 'Chips' };

export function chips(amount: number): Chips {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new RangeError(`Montant de jetons invalide : ${amount}`);
  }
  return amount as Chips;
}

export function toChips(value: Chips | number): Chips {
  return chips(value);
}

/** Formatage pour l'affichage : `12500` -> `12 500`. */
const NBSP = '\u00a0';

export function formatChips(amount: Chips | number): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** Variante compacte pour les gros gains : 12 400 -> `12,4 k`. */
export function formatChipsCompact(amount: Chips | number): string {
  if (amount < 1_000) return String(amount);
  const kilo = amount / 1_000;
  const text = kilo >= 100 ? String(Math.round(kilo)) : kilo.toFixed(1).replace(/\.0$/, '');
  return `${text}${NBSP}k`;
}

/** Ratio gain / mise, en pourcentage arrondi (0 quand la mise est nulle). */
export function payoutRatio(stake: Chips | number, payout: Chips | number): number {
  if (stake === 0) return 0;
  return Math.round((payout / stake) * 100);
}
