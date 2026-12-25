import { readAt } from '../../core/utils/guards';
import type { RandomSource } from '../../core/rng/random-source';
import { chips, type Chips } from '../../core/money/chips';
import type { Fixture, Selection, SelectionId } from './fixtures';
import { priceFor } from './odds';

/**
 * Règlement des paris fictifs.
 *
 * Point central, et c'est ce qui distingue cette table d'un vrai bookmaker : **le résultat est tiré
 * dans les probabilités annoncées**. Aucun match n'existe, donc personne ne triche, personne ne sait
 * mieux que toi, et le seul avantage sur la table est celui que la marge te laisse — moins 8 %.
 *
 * Le joueur qui croit avoir « un flair » pour une équipe fictive vérifie son intuition sur 200
 * tickets : la table lui rend exactement le taux calculé. C'est le but pédagogique du Paris Ligue 1.
 */

export interface TicketLeg {
  readonly fixtureId: string;
  readonly selectionId: SelectionId;
  readonly odds: number;
  readonly trueProbability: number;
}

export interface PlacedTicket {
  readonly legs: readonly TicketLeg[];
  readonly stake: Chips;
  readonly combinedOdds: number;
}

export interface LegOutcome {
  readonly leg: TicketLeg;
  readonly winner: Selection;
  readonly won: boolean;
}

export interface TicketOutcome {
  readonly ticket: PlacedTicket;
  readonly legs: readonly LegOutcome[];
  readonly won: boolean;
  readonly payout: Chips;
}

/** Tire l'issue d'une épreuve dans sa distribution déclarée. */
export function drawResult(fixture: Fixture, rng: RandomSource): Selection {
  const roll = rng.next();
  let cumulative = 0;
  for (const selection of fixture.selections) {
    cumulative += selection.probability;
    if (roll < cumulative) return selection;
  }
  return readAt(fixture.selections, fixture.selections.length - 1, 'issues');
}

export function buildTicket(
  fixtures: readonly Fixture[],
  picks: readonly { fixtureId: string; selectionId: SelectionId }[],
  stake: Chips,
): PlacedTicket {
  const legs: TicketLeg[] = picks.map((pick) => {
    const fixture = fixtures.find((entry) => entry.id === pick.fixtureId);
    const selection = fixture?.selections.find((entry) => entry.id === pick.selectionId);
    if (fixture === undefined || selection === undefined) {
      throw new RangeError(`Pari inconnu : ${pick.fixtureId}/${pick.selectionId}`);
    }
    const price = priceFor(fixture, selection);
    return {
      fixtureId: fixture.id,
      selectionId: selection.id,
      odds: price.odds,
      trueProbability: price.trueProbability,
    };
  });

  const combinedOdds = Math.round(legs.reduce((product, leg) => product * leg.odds, 1) * 100) / 100;
  return { legs, stake, combinedOdds };
}

/** Liquide un ticket : toutes les jambes doivent passer. */
export function settleTicket(
  ticket: PlacedTicket,
  fixtures: readonly Fixture[],
  rng: RandomSource,
): TicketOutcome {
  const legs = ticket.legs.map((leg) => {
    const fixture = readAt(
      fixtures,
      fixtures.findIndex((entry) => entry.id === leg.fixtureId),
      'épreuve',
    );
    const winner = drawResult(fixture, rng);
    return { leg, winner, won: winner.id === leg.selectionId };
  });

  const won = legs.every((outcome) => outcome.won);
  const payout = won ? chips(Math.floor(Number(ticket.stake) * ticket.combinedOdds)) : chips(0);
  return { ticket, legs, won, payout };
}

// Les deux chiffres de marge vivent dans `odds.ts` : une seule formule, un seul endroit où mentir.
export { parlayRtp, singleBetRtp } from './odds';
