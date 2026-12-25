import { readAt } from '../../core/utils/guards';
import { BOOK_MARGIN, type Fixture, type Selection, type SelectionId } from './fixtures';

/**
 * Cotes, probabilités et marge — le trio qu'un bookmaker n'affiche jamais ensemble.
 *
 * Une cote décimale `o` signifie : « tu reçois o fois ta mise si ça arrive », donc le bookmaker lui
 * attribue la probabilité implicite `1/o`. Additionne ces probabilités sur toutes les issues d'un
 * match : tu tombes au-dessus de 100 %. L'excès, c'est la **marge**, et le retour au joueur vaut
 * exactement `1 / surcote`.
 *
 * Un seul calcul, mais il dit tout : parier sur un match n'est pas prédire l'avenir, c'est acheter
 * un ticket à un prix gonflé de 8 %. Le module renvoie les trois nombres pour chaque pari, et la vue les montre.
 */

export interface BetPrice {
  readonly fixtureId: string;
  readonly selectionId: SelectionId;
  readonly label: string;
  /** Probabilité réelle annoncée, en %. */
  readonly trueProbability: number;
  /** Cote décimale proposée, mise incluse. */
  readonly odds: number;
  /** Probabilité que la cote implique, en %. Toujours supérieure à la vraie. */
  readonly implied: number;
  /** Retour attendu sur ce pari, en %. Ne dépend pas du choix : c'est 1 / (1 + marge). */
  readonly rtp: number;
}

export function priceFor(fixture: Fixture, selection: Selection): BetPrice {
  const odds = Math.round((1 / (selection.probability * (1 + BOOK_MARGIN))) * 100) / 100;
  return {
    fixtureId: fixture.id,
    selectionId: selection.id,
    label: selection.label,
    trueProbability: Math.round(selection.probability * 10_000) / 100,
    odds,
    implied: Math.round((1 / odds) * 10_000) / 100,
    rtp: Math.round((1 / (1 + BOOK_MARGIN)) * 10_000) / 100,
  };
}

/** Somme des probabilités implicites d'une épreuve : la surcote, en % (108 % avec 8 % de marge). */
export function overround(fixture: Fixture): number {
  const total = fixture.selections.reduce((sum, s) => sum + 1 / priceFor(fixture, s).odds, 0);
  return Math.round(total * 10_000) / 100;
}

/** Ce que le bookmaker garde sur l'épreuve, en %. */
export function marginPercent(): number {
  return Math.round((1 - 1 / (1 + BOOK_MARGIN)) * 10_000) / 100;
}

export interface ParlayLeg {
  readonly fixtureId: string;
  readonly selectionId: SelectionId;
}

export interface ParlayQuote {
  readonly legs: readonly BetPrice[];
  readonly combinedOdds: number;
  /** Probabilité réelle du combiné, en %. */
  readonly trueProbability: number;
  /** Probabilité implicite du combiné, en %. */
  readonly implied: number;
  /** Retour attendu, en %. Il chute d'un facteur 92,6 % à chaque jambe. */
  readonly rtp: number;
  readonly broken: boolean;
}

/**
 * Cote d'un combiné.
 *
 * Multiplier les cotes semble multiplier les chances. En réalité chaque jambe ajoute sa marge :
 * deux jambes = 85,7 % de retour, trois = 79,4 %, cinq = 68,5 %. C'est LE point que cette table
 * existe pour montrer, chiffres à l'appui.
 */
export function quoteParlay(
  fixtureList: readonly Fixture[],
  legs: readonly ParlayLeg[],
): ParlayQuote {
  const prices: BetPrice[] = [];

  for (const leg of legs) {
    const fixture = fixtureList.find((entry) => entry.id === leg.fixtureId);
    const selection = fixture?.selections.find((entry) => entry.id === leg.selectionId);
    if (fixture === undefined || selection === undefined) {
      return {
        legs: prices,
        combinedOdds: 0,
        trueProbability: 0,
        implied: 0,
        rtp: 0,
        broken: true,
      };
    }
    prices.push(priceFor(fixture, selection));
  }

  if (prices.length === 0) {
    return { legs: [], combinedOdds: 1, trueProbability: 0, implied: 0, rtp: 0, broken: false };
  }

  const combinedOdds =
    Math.round(prices.reduce((product, price) => product * price.odds, 1) * 100) / 100;
  const trueProbability =
    Math.round(
      prices.reduce((product, price) => product * (price.trueProbability / 100), 1) * 10_000,
    ) / 100;
  const implied = Math.round((1 / combinedOdds) * 10_000) / 100;

  return {
    legs: prices,
    combinedOdds,
    trueProbability,
    implied,
    rtp: Math.round(Math.pow(1 / (1 + BOOK_MARGIN), prices.length) * 10_000) / 100,
    broken: false,
  };
}

/** Issue la plus probable d'une épreuve — seulement pour habiller l'affiche, jamais pour payer. */
export function favourite(fixture: Fixture): Selection {
  return readAt(
    [...fixture.selections].sort((a, b) => b.probability - a.probability),
    0,
    'issue',
  );
}

/** Marge de la table, en % : identique sur toutes les jambes, et sur tous les tickets simples. */
export function singleBetRtp(): number {
  return Math.round((1 / (1 + BOOK_MARGIN)) * 10_000) / 100;
}

/** Retour d'un combiné de `legs` jambes, en %. La table l'affiche avant validation. */
export function parlayRtp(legs: number): number {
  if (legs === 0) return 0;
  return Math.round(Math.pow(1 / (1 + BOOK_MARGIN), legs) * 10_000) / 100;
}
