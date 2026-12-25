import { describe, expect, it } from 'vitest';
import { describeSimulation, rulesAsText, simulate } from '../src/games/blackjack/simulate';
import { computeOdds } from '../src/games/slots/odds';

/**
 * Le blackjack n'a pas de RTP exact : il dépend des décisions du joueur.
 * On le mesure donc, stratégie de base appliquée, graine fixe — et on verrouille la fourchette.
 * C'est ce nombre qui alimente la note « ≈ 99,5 % » affichée sur la table.
 */

const result = simulate(60_000);

describe('simulation blackjack · stratégie de base', () => {
  it('tombe dans la fourchette attendue pour 6 jeux, S17, blackjack 3:2', () => {
    console.info(`[blackjack] ${describeSimulation(result)}`);
    expect(result.rtp).toBeGreaterThanOrEqual(97);
    expect(result.rtp).toBeLessThan(101);
  });

  it('produit des blackjack naturels autour d’un tour sur 21', () => {
    const perRound = result.naturals / result.rounds;
    expect(perRound).toBeGreaterThan(0.035);
    expect(perRound).toBeLessThan(0.065);
  });

  it('est reproductible à graine égale', () => {
    expect(simulate(5_000, 777).rtp).toBe(simulate(5_000, 777).rtp);
  });

  it('ne crée ni ne détruit de jetons au-delà de l’avantage de la maison', () => {
    expect(Number(result.paid)).toBeLessThanOrEqual(Number(result.wagered) * 1.1);
    expect(result.rounds).toBe(60_000);
  });

  it('gagne plus souvent qu’une machine à sous ne gagne de tours, mais moins fort', () => {
    // Contrôles croisés : les deux tables doivent rester dans un rapport jouable.
    expect(result.wins / result.rounds).toBeGreaterThan(0.3);
    expect(computeOdds().rtp).toBeLessThan(result.rtp);
  });
});

describe('écran règles', () => {
  it('énonce au moins huit règles appliquées', () => {
    expect(rulesAsText().length).toBeGreaterThanOrEqual(8);
    expect(rulesAsText().join(' ')).toContain('3:2');
  });

  it('reformule la simulation en phrase lisible', () => {
    // `toLocaleString('fr-FR')` sépare les milliers avec une espace fine insécable (U+202F) :
    // on vérifie le motif plutôt qu'un caractère d'espacement précis.
    expect(describeSimulation({ ...result, rounds: 1_000 })).toMatch(
      /^RTP mesuré [\d.]+ % sur 1\s000 tours/,
    );
  });
});

describe('garde-fou d’économie', () => {
  it('les deux tables restent sous le seuil de rentabilité pour le joueur', () => {
    expect(computeOdds().rtp).toBeLessThan(100);
    expect(result.rtp).toBeLessThan(100);
  });
});
