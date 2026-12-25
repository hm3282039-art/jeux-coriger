import { describe, expect, it } from 'vitest';
import { chips } from '../src/core/money/chips';
import { readAt } from '../src/core/utils/guards';
import { createSeededRng } from '../src/core/rng/random-source';
import {
  BOOK_MARGIN,
  FIXTURES,
  LIGUE1_STANDINGS,
  TEAMS,
  probabilitiesTotal,
} from '../src/games/betting/fixtures';
import {
  marginPercent,
  overround,
  parlayRtp,
  priceFor,
  quoteParlay,
  singleBetRtp,
} from '../src/games/betting/odds';
import { buildTicket, drawResult, settleTicket } from '../src/games/betting/engine';

/** Écart-type du retour observé sur un pari à cote `m`, gagnant avec probabilité `p`. */
function standardError(m: number, p: number, rounds: number): number {
  return (Math.sqrt(m * m * p * (1 - p)) / Math.sqrt(rounds)) * 100;
}

/**
 * Paris Ligue 1 n'existe que pour une démonstration : une cote est un prix, pas une prédiction.
 * Les tests vérifient que la marge annoncée est bien celle qui est appliquée, jambe après jambe.
 */

describe('fabrication des cotes', () => {
  it('chaque épreuve déclare des probabilités qui somment à 1', () => {
    for (const fixture of FIXTURES) {
      expect(probabilitiesTotal(fixture), fixture.id).toBe(1);
      expect(fixture.selections.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('applique la marge de 8 % à chaque cote', () => {
    const fixture = readAt(FIXTURES, 0, 'épreuve');
    const home = readAt(fixture.selections, 0, 'issue');
    const price = priceFor(fixture, home);
    const fair = 1 / home.probability;
    expect(price.odds).toBeCloseTo(fair / (1 + BOOK_MARGIN), 2);
    expect(price.odds).toBeLessThan(fair + 0.01); // la cote proposée est toujours plus basse que la cote juste
  });

  it('affiche la probabilité réelle, pas seulement la cote', () => {
    const fixture = readAt(FIXTURES, 2, 'épreuve');
    for (const selection of fixture.selections) {
      const price = priceFor(fixture, selection);
      expect(price.trueProbability).toBeCloseTo(selection.probability * 100, 1);
      expect(price.implied).toBeGreaterThan(price.trueProbability);
    }
  });

  it('crée une surcote de 108 % : c’est là que vit la marge', () => {
    for (const fixture of FIXTURES) {
      // L'arrondi des cotes au centième peut déplacer la somme de très peu.
      expect(Math.abs(overround(fixture) - 108), fixture.id).toBeLessThan(0.6);
    }
    expect(marginPercent()).toBeCloseTo(7.41, 1);
  });

  it('ne dépend pas de l’issue choisie : le retour est le même partout', () => {
    const rtps = new Set<number>();
    for (const fixture of FIXTURES) {
      for (const selection of fixture.selections) {
        rtps.add(priceFor(fixture, selection).rtp);
      }
    }
    expect([...rtps]).toEqual([singleBetRtp()]);
    expect(singleBetRtp()).toBeCloseTo(92.59, 1);
  });
});

describe('combinés', () => {
  const legs = [
    { fixtureId: readAt(FIXTURES, 0, 'épreuve').id, selectionId: 'home' as const },
    { fixtureId: readAt(FIXTURES, 1, 'épreuve').id, selectionId: 'away' as const },
    { fixtureId: readAt(FIXTURES, 2, 'épreuve').id, selectionId: 'draw' as const },
  ];

  it('multiplie les cotes', () => {
    const quote = quoteParlay(FIXTURES, legs);
    const product = quote.legs.reduce((acc, leg) => acc * leg.odds, 1);
    expect(quote.combinedOdds).toBeCloseTo(product, 1);
    expect(quote.combinedOdds).toBeGreaterThan(1);
  });

  it('divise le retour à chaque jambe ajoutée', () => {
    expect(parlayRtp(1)).toBeCloseTo(92.59, 1);
    expect(parlayRtp(2)).toBeCloseTo(85.73, 1);
    expect(parlayRtp(3)).toBeCloseTo(79.38, 1);
    expect(parlayRtp(5)).toBeLessThan(70);
    expect(parlayRtp(3)).toBeLessThan(parlayRtp(2));
    expect(parlayRtp(6)).toBeLessThan(parlayRtp(1));
  });

  it('annonce une probabilité réelle plus basse que la probabilité implicite', () => {
    const quote = quoteParlay(FIXTURES, legs);
    expect(quote.broken).toBe(false);
    expect(quote.trueProbability).toBeGreaterThan(0);
    expect(quote.implied).toBeGreaterThan(quote.trueProbability);
  });

  it('signale une jambe impossible', () => {
    const quote = quoteParlay(FIXTURES, [{ fixtureId: 'inconnue', selectionId: 'home' }]);
    expect(quote.broken).toBe(true);
  });
});

describe('tirage des résultats', () => {
  it('ne sort que des issues déclarées', () => {
    const rng = createSeededRng(5);
    for (const fixture of FIXTURES) {
      const declared = fixture.selections.map((selection) => selection.id);
      for (let i = 0; i < 400; i += 1) {
        expect(declared).toContain(drawResult(fixture, rng).id);
      }
    }
  });

  it('respecte les probabilités annoncées sur un grand échantillon', () => {
    const rng = createSeededRng(77);
    const rounds = 100_000;
    const counts = new Map<string, number>();
    const reference = readAt(FIXTURES, 0, 'épreuve');
    for (let i = 0; i < rounds; i += 1) {
      const winner = drawResult(reference, rng);
      counts.set(winner.id, (counts.get(winner.id) ?? 0) + 1);
    }
    for (const selection of reference.selections) {
      const observed = (counts.get(selection.id) ?? 0) / rounds;
      expect(Math.abs(observed - selection.probability), selection.id).toBeLessThan(0.01);
    }
  });

  it('habille une journée simulée aux couleurs de la Ligue 1', () => {
    // Les clubs sont réels (ambiance « site de paris »), les affiches et les résultats sont
    // simulés dans les probabilités annoncées : la page le dit partout où elle affiche un club.
    expect(FIXTURES.length).toBe(9);
    expect(TEAMS).toHaveLength(18);
    expect(LIGUE1_STANDINGS).toHaveLength(18);

    const played = new Set<string>();
    for (const fixture of FIXTURES) {
      expect(fixture.competition).toBe('Ligue 1');
      expect(fixture.discipline).toBe('Ligue 1');
      expect(fixture.homeTeam.name).toBe(fixture.home);
      expect(fixture.awayTeam.name).toBe(fixture.away);
      expect(fixture.homeTeam.id).not.toBe(fixture.awayTeam.id);
      expect(fixture.stadium.length).toBeGreaterThan(3);
      played.add(fixture.homeTeam.id);
      played.add(fixture.awayTeam.id);
    }
    // Une journée complète : les dix-huit clubs, chacun deux fois (domicile et extérieur confondus,
    // une seule apparition par club dans cette journée).
    expect(played.size).toBe(18);
    expect(FIXTURES.filter((fixture) => fixture.featured === true)).toHaveLength(1);
    expect(FIXTURES.find((fixture) => fixture.featured === true)?.home).toContain('Paris');
  });
});

/** Erreur-type du retour d'un flux de paris simples, sur le même mélange que le test. */
function standardBetSE(rounds: number): number {
  const perRound = FIXTURES.flatMap((fixture) =>
    fixture.selections.map((selection) => {
      const price = priceFor(fixture, selection);
      return Math.pow(price.odds, 2) * selection.probability * (1 - selection.probability);
    }),
  );
  const average = perRound.reduce((a, b) => a + b, 0) / perRound.length;
  return (Math.sqrt(average) / Math.sqrt(rounds)) * 100;
}

function combinedSE(rounds: number): number {
  const legs = [0, 1, 2].map((offset) => {
    const fixture = readAt(FIXTURES, offset, 'épreuve');
    const selection = readAt(fixture.selections, 0, 'issue');
    return { odds: priceFor(fixture, selection).odds, p: selection.probability };
  });
  const m = legs.reduce((product, leg) => product * leg.odds, 1);
  const p = legs.reduce((product, leg) => product * leg.p, 1);
  return standardError(m, p, rounds);
}

describe('règlement des tickets', () => {
  it('paie la cote annoncée quand la jambe passe, et rien sinon', () => {
    const fixture = readAt(FIXTURES, 4, 'épreuve');
    const rng = createSeededRng(3);
    const selection = readAt(fixture.selections, 0, 'issue');
    const price = priceFor(fixture, selection);
    const ticket = buildTicket(
      FIXTURES,
      [{ fixtureId: fixture.id, selectionId: selection.id }],
      chips(100),
    );

    const outcome = settleTicket(ticket, FIXTURES, rng);
    const expected = outcome.won ? Math.floor(100 * price.odds) : 0;
    expect(Number(outcome.payout)).toBe(expected);
    expect(outcome.legs.every((leg) => leg.won)).toBe(outcome.won);
    if (outcome.won) {
      expect(outcome.legs[0]?.winner.id).toBe(selection.id);
    } else {
      expect(outcome.legs[0]?.winner.id).not.toBe(selection.id);
    }
  });

  it('liquide toutes les jambes : une seule ratée suffit à tout perdre', () => {
    const rng = createSeededRng(8);
    const legs = FIXTURES.slice(0, 3).map((fixture) => ({
      fixtureId: fixture.id,
      selectionId: readAt(fixture.selections, 0, 'issue').id,
    }));
    const ticket = buildTicket(FIXTURES, legs, chips(25));
    const outcome = settleTicket(ticket, FIXTURES, rng);
    const allWon = outcome.legs.every((entry) => entry.won);
    expect(outcome.won).toBe(allWon);
    expect(Number(outcome.payout)).toBe(allWon ? Math.floor(25 * ticket.combinedOdds) : 0);
  });

  it('rend 92,6 % sur un long flux de paris simples', () => {
    const rng = createSeededRng(202_612);
    const rounds = 200_000;
    // Mise de 1 000 : l'arrondi au jeton entier du paiement coûte alors moins de 0,1 %, et le test
    // mesure la cote, pas le plancher de `settleTicket` sur une mise de 10 jetons.
    const stake = 1000;
    let staked = 0;
    let paid = 0;
    for (let i = 0; i < rounds; i += 1) {
      const fixture = readAt(FIXTURES, i % FIXTURES.length, 'épreuve');
      const selection = readAt(fixture.selections, i % fixture.selections.length, 'issue');
      const ticket = buildTicket(
        FIXTURES,
        [{ fixtureId: fixture.id, selectionId: selection.id }],
        chips(stake),
      );
      const outcome = settleTicket(ticket, FIXTURES, rng);
      staked += stake;
      paid += Number(outcome.payout);
    }
    const observed = (paid / staked) * 100;
    const se = standardBetSE(rounds);
    expect(Math.abs(observed - singleBetRtp()), `±${se.toFixed(2)} points`).toBeLessThan(4 * se);
  });

  it('plombe le retour des combinés, exactement comme calculé', () => {
    const rng = createSeededRng(4242);
    const rounds = 40_000;
    let staked = 0;
    let paid = 0;
    for (let i = 0; i < rounds; i += 1) {
      const legs = [0, 1, 2].map((offset) => {
        const fixture = readAt(FIXTURES, (i + offset) % FIXTURES.length, 'épreuve');
        return { fixtureId: fixture.id, selectionId: readAt(fixture.selections, 0, 'issue').id };
      });
      const ticket = buildTicket(FIXTURES, legs, chips(10));
      const outcome = settleTicket(ticket, FIXTURES, rng);
      staked += 10;
      paid += Number(outcome.payout);
    }
    const observed = (paid / staked) * 100;
    expect(observed).toBeLessThan(singleBetRtp()); // la promesse du fichier odds.ts
    expect(Math.abs(observed - parlayRtp(3))).toBeLessThan(4 * combinedSE(rounds));
  });
});
