import { chips, type Chips } from '../../core/money/chips';
import { createSeededRng, type RandomSource } from '../../core/rng/random-source';
import { BJ_RULES } from './config';
import {
  deal,
  double,
  emptyState,
  hit,
  legalActions,
  nextRound,
  playDealer,
  settle,
  split,
  stand,
  type BlackjackState,
} from './engine';
import { suggest } from './strategy';

/**
 * Simulation de la Table Noire : d'où vient le « ≈ 99,5 % » affiché dans l'onglet Règles.
 *
 * L'RTP du blackjack dépend des décisions du joueur, donc il n'existe pas de nombre exact.
 * On le mesure : stratégie de base appliquée tour à tour, graine fixe, et on vérifie le résultat
 * dans `tests/blackjack-sim.test.ts`. C'est un ordre de grandeur honnête, pas une promesse.
 */

export interface SimulationResult {
  readonly rounds: number;
  readonly wagered: Chips;
  readonly paid: Chips;
  /** Pourcentage, comme partout dans le projet. */
  readonly rtp: number;
  readonly naturals: number;
  readonly busts: number;
  readonly wins: number;
  readonly pushes: number;
}

export function simulate(
  rounds: number,
  seed = 20_261_225,
  stake: Chips = chips(10),
): SimulationResult {
  const rng: RandomSource = createSeededRng(seed);
  let state: BlackjackState = emptyState(rng);
  let wagered = chips(0);
  let paid = chips(0);
  let naturals = 0;
  let busts = 0;
  let wins = 0;
  let pushes = 0;

  for (let round = 0; round < rounds; round += 1) {
    state = deal(stake, rng, state);

    // Le joueur suit la stratégie de base tant qu'il a la main.
    for (let guard = 0; guard < 12 && state.phase === 'player'; guard += 1) {
      const hand = state.hands[state.active];
      const up = state.dealer[0];
      if (hand === undefined || up === undefined) break;

      const legal = legalActions(state);
      const move = suggest(hand.cards, up, {
        canDouble: legal.canDouble,
        canSplit: legal.canSplit,
      });
      switch (move) {
        case 'hit':
          state = hit(state, rng);
          break;
        case 'stand':
          state = stand(state);
          break;
        case 'double':
          state = double(state, rng).state;
          break;
        case 'split':
          state = split(state, rng).state;
          break;
      }
    }

    state = settle(playDealer(state, rng));
    const outcome = state.outcome;
    if (outcome === null) throw new Error('Simulation : tour non soldé.');

    wagered = chips(wagered + outcome.stake);
    paid = chips(paid + outcome.payout);
    if (outcome.verdict === 1) wins += 1;
    if (outcome.verdict === 0) pushes += 1;

    for (const hand of state.hands) {
      if (hand.verdict === 'blackjack') naturals += 1;
      if (hand.verdict === 'bust') busts += 1;
    }

    state = nextRound(state);
  }

  return {
    rounds,
    wagered,
    paid,
    rtp: Math.round((paid / wagered) * 10_000) / 100,
    naturals,
    busts,
    wins,
    pushes,
  };
}

/** Résumé textuel pour l'écran Règles. */
export function describeSimulation(result: SimulationResult): string {
  const naturalsPerRound = (result.naturals / result.rounds) * 100;
  return (
    `RTP mesuré ${result.rtp} % sur ${result.rounds.toLocaleString('fr-FR')} tours · ` +
    `blackjacks ${naturalsPerRound.toFixed(2)} % des mains · ${result.busts.toLocaleString('fr-FR')} sauts`
  );
}

/** Règles appliquées, en français, pour la modale « Règles de la table ». */
export function rulesAsText(): readonly string[] {
  return [
    `${BJ_RULES.decks} jeux dans le sabot, réassort sous ${Math.round(BJ_RULES.reshuffleBelow * 100)} % de cartes restantes.`,
    BJ_RULES.dealerStandsOnSoft17
      ? 'Le croupier reste sur 17, y compris soft.'
      : 'Le croupier tire sur 17 soft.',
    'Blackjack naturel payé 3:2. Un 21 après séparation paie 1:1.',
    BJ_RULES.doubleOnAnyTwo
      ? 'Double possible sur n’importe quelles deux cartes.'
      : 'Double limité aux 9-11.',
    BJ_RULES.doubleAfterSplit
      ? 'Le double reste permis après une séparation.'
      : 'Pas de double après séparation.',
    BJ_RULES.splitAcesGetOneCard
      ? 'Un as séparé ne reçoit qu’une carte.'
      : 'Les as séparés se jouent normalement.',
    `Séparation limitée à ${BJ_RULES.maxHands} mains.`,
    'Le croupier vérifie son blackjack avant que le joueur ne joue (règle « peek »).',
    'Assurance et abandon non proposés : on garde des règles simples et lisibles.',
  ];
}
