import { describe, expect, it } from 'vitest';
import { chips } from '../src/core/money/chips';
import { createSeededRng } from '../src/core/rng/random-source';
import { GameActionError } from '../src/core/utils/guards';
import {
  activeHandValue,
  deal,
  double,
  emptyState,
  hit,
  legalActions,
  nextRound,
  playDealer,
  rigShoe,
  settle,
  showingPair,
  split,
  stand,
  type BlackjackState,
} from '../src/games/blackjack/engine';
import { handValue } from '../src/games/blackjack/hand';
import type { Card, Rank, Suit } from '../src/games/blackjack/deck';

/**
 * Tests de règles, sabot truqué.
 *
 * `dealt()` place les cartes dans l'ordre réel de distribution (joueur, croupier, joueur,
 * croupier), puis laisse une réserve pour les tirages. Chaque scénario vérifie donc UNE règle,
 * sans jamais dépendre de l'aléatoire.
 */

const rng = createSeededRng(2026);
const STAKE = chips(100);
const total = (cards: readonly Card[]): number => handValue(cards).total;

function card(rank: Rank, index: number, suit: Suit = 'spade'): Card {
  return { id: `r${index}-${rank}`, rank, suit };
}

function dealt(
  player: readonly [Rank, Rank],
  dealer: readonly [Rank, Rank],
  reserve: readonly Rank[] = ['3', '4', '5', '6'],
): BlackjackState {
  // Le réassort se déclenche sous 4 cartes restantes : on garnit toujours la réserve au-delà de
  // ce seuil, sinon le moteur reconstruirait un sabot et le test ne mesurerait plus la règle visée.
  const padded = [...reserve];
  while (padded.length < 12) padded.push('2');

  const spec: readonly [Rank, Suit?][] = [
    [player[0]],
    [dealer[0]],
    [player[1]],
    [dealer[1]],
    ...padded.map((rank) => [rank, 'club'] as [Rank, Suit]),
  ];
  const shoe = spec.map(([rank, suit = 'heart'], index) => card(rank, index, suit));
  return deal(STAKE, rng, rigShoe(emptyState(rng, 1), shoe));
}

describe('blackjack · donne', () => {
  it('distribue deux cartes à chacun, dans l’ordre de la table', () => {
    const state = dealt(['7', 'K'], ['9', '2']);
    expect(state.hands).toHaveLength(1);
    expect(state.hands[0]?.cards.map((c) => c.rank)).toEqual(['7', 'K']);
    expect(state.dealer.map((c) => c.rank)).toEqual(['9', '2']);
    expect(state.holeRevealed).toBe(false);
    expect(state.phase).toBe('player');
  });

  it('clôture immédiatement sur un 21 naturel du joueur', () => {
    const state = dealt(['A', 'K'], ['9', '7']);
    expect(state.phase).toBe('dealer');
    expect(state.hands[0]?.done).toBe(true);
  });

  it('applique le peek : le blackjack du croupier coupe la main', () => {
    const state = dealt(['10', '9'], ['A', 'K']);
    expect(state.phase).toBe('dealer');
    expect(state.holeRevealed).toBe(true);
    const settled = settle(state);
    expect(settled.outcome?.payout).toBe(0);
    expect(settled.outcome?.verdict).toBe(-1);
  });

  it('refuse une mise hors limites', () => {
    const base = rigShoe(emptyState(rng, 1), [
      card('2', 0),
      card('3', 1),
      card('4', 2),
      card('5', 3),
    ]);
    expect(() => deal(chips(5), rng, base)).toThrow(GameActionError);
    expect(() => deal(chips(600), rng, base)).toThrow(GameActionError);
  });

  it('refuse de donner deux fois de suite', () => {
    const state = dealt(['2', '3'], ['4', '5']);
    expect(() => deal(STAKE, rng, state)).toThrow(GameActionError);
  });
});

describe('blackjack · décisions du joueur', () => {
  it('tire jusqu’au saut, puis rend la main au croupier', () => {
    let state = dealt(['6', '7'], ['9', '2']);
    expect(state.phase).toBe('player');
    state = hit(state, rng);
    expect(state.hands[0]?.cards).toHaveLength(3);
    expect(total(state.hands[0]?.cards ?? [])).toBe(16);
    state = hit(state, rng);
    expect(total(state.hands[0]?.cards ?? [])).toBe(20);
    expect(state.phase).toBe('player');
    state = hit(state, rng);
    expect(total(state.hands[0]?.cards ?? [])).toBe(25);
    expect(state.phase).toBe('dealer');
    expect(state.hands[0]?.done).toBe(true);
  });

  it('reste ferme la main et interdit de rejouer après', () => {
    const state = dealt(['10', 'K'], ['9', '2']);
    expect(legalActions(state).canStand).toBe(true);
    const afterStand = stand(state);
    expect(afterStand.phase).toBe('dealer');
    expect(() => stand(afterStand)).toThrow(GameActionError);
  });

  it('double : mise doublée, une seule carte, main close', () => {
    const state = dealt(['6', '5'], ['9', '2']);
    const result = double(state, rng);
    expect(result.extra).toBe(STAKE);
    expect(result.state.hands[0]?.stake).toBe(200);
    expect(result.state.hands[0]?.cards).toHaveLength(3);
    expect(result.state.hands[0]?.doubled).toBe(true);
    expect(result.state.phase).toBe('dealer');
  });

  it('sépare une paire en deux mains autonomes', () => {
    const state = dealt(['8', '8'], ['9', '2']);
    expect(showingPair(state)).toBe(true);
    const result = split(state, rng);
    expect(result.state.hands).toHaveLength(2);
    expect(result.state.hands.map((hand) => hand.stake)).toEqual([100, 100]);
    expect(result.state.active).toBe(0);
    expect(result.extra).toBe(STAKE);
  });

  it('ne distribue qu’une carte aux as séparés, et paie 1:1 le 21 issu d’une séparation', () => {
    const state = dealt(['A', 'A'], ['9', '2'], ['K', '6', '5', '4']);
    const result = split(state, rng);
    expect(result.state.hands[0]?.cards).toHaveLength(2);
    expect(result.state.hands[0]?.done).toBe(true);
    expect(result.state.hands[1]?.done).toBe(true);
    expect(total(result.state.hands[0]?.cards ?? [])).toBe(21);

    const settled = settle(playDealer(result.state, rng));
    expect(settled.hands.some((hand) => hand.verdict === 'blackjack')).toBe(false);
    // Le croupier a 19 : la main à 21 gagne 1:1 (200 rendus), l'autre (16) perd.
    expect(settled.outcome?.payout).toBe(200);
  });

  it('refuse une action hors phase', () => {
    const betting = rigShoe(emptyState(rng, 1), [
      card('2', 0),
      card('3', 1),
      card('4', 2),
      card('5', 3),
    ]);
    expect(() => hit(betting, rng)).toThrow(GameActionError);
    expect(() => stand(betting)).toThrow(GameActionError);
    expect(() => double(betting, rng)).toThrow(GameActionError);
    expect(() => split(betting, rng)).toThrow(GameActionError);
  });
});

describe('blackjack · croupier', () => {
  it('reste sur 17 dur', () => {
    const played = playDealer(dealt(['10', '9'], ['7', '10'], ['9', '9', '9', '9']), rng);
    expect(played.dealer).toHaveLength(2);
    expect(total(played.dealer)).toBe(17);
  });

  it('reste sur 17 soft (règle S17 de la table)', () => {
    const played = playDealer(dealt(['10', '9'], ['A', '6'], ['9', '9', '9', '9']), rng);
    expect(played.dealer).toHaveLength(2);
    expect(total(played.dealer)).toBe(17);
    expect(handValue(played.dealer).soft).toBe(true);
  });

  it('tirerait sur 17 soft si la table était en H17', () => {
    const played = playDealer(dealt(['10', '9'], ['A', '6'], ['9', '9', '9', '9']), rng, {
      dealerStandsOnSoft17: false,
    });
    expect(played.dealer.length).toBeGreaterThan(2);
    expect(total(played.dealer)).toBe(25); // 11 + 9 + 9, l'as est retombé à 1
  });

  it('révèle la carte cachée avant de jouer', () => {
    const played = playDealer(dealt(['10', '5'], ['9', '2']), rng);
    expect(played.holeRevealed).toBe(true);
  });
});

describe('blackjack · paiements', () => {
  it('paie le blackjack 3:2', () => {
    const settled = settle(dealt(['A', 'K'], ['9', '7']));
    expect(settled.outcome?.payout).toBe(250);
    expect(settled.outcome?.headline).toContain('Blackjack');
    expect(settled.outcome?.verdict).toBe(1);
  });

  it('paie 2:1 retour (mise + gain) une victoire simple', () => {
    // Croupier 11 -> tire un 6 -> 17, planté : il rend 200 sur la main à 19.
    const settled = settle(playDealer(dealt(['10', '9'], ['9', '2'], ['6', '6', '6', '6']), rng));
    expect(settled.outcome?.payout).toBe(200);
    expect(settled.outcome?.verdict).toBe(1);
  });

  it('rend la mise sur une égalité', () => {
    const settled = settle(playDealer(dealt(['10', '9'], ['10', '9'], ['5', '4', '3', '2']), rng));
    expect(total(settled.dealer)).toBe(19);
    expect(settled.outcome?.payout).toBe(100);
    expect(settled.outcome?.verdict).toBe(0);
  });

  it('ne rend rien sur un saut', () => {
    // 6 + 7 = 13, réserve 3/4/5 : trois cartes de plus font 25, la main saute.
    const busted = hit(hit(hit(dealt(['6', '7'], ['9', '2']), rng), rng), rng);
    const settled = settle(playDealer(busted, rng));
    expect(settled.hands[0]?.verdict).toBe('bust');
    expect(settled.outcome?.payout).toBe(0);
  });

  it('égale deux blackjack', () => {
    const settled = settle(dealt(['A', 'K'], ['A', 'K'], ['5', '4', '3', '2']));
    expect(settled.outcome?.payout).toBe(100);
    expect(settled.hands[0]?.verdict).toBe('push');
  });

  it('liste un détail par main', () => {
    const settled = settle(playDealer(dealt(['10', '9'], ['9', '2']), rng));
    expect(settled.outcome?.details.length).toBe(1);
    expect(settled.outcome?.details[0]).toContain('Main');
  });
});

describe('blackjack · sabot', () => {
  it('consomme le sabot puis enchaîne les donnes', () => {
    const start = dealt(['10', '9'], ['8', '7']);
    const settled = settle(playDealer(start, rng));
    const next = nextRound(settled);
    expect(next.phase).toBe('betting');
    expect(next.hands).toHaveLength(0);
    expect(next.shoe.length).toBeLessThan(start.shoe.length);
  });

  it('réassortit un sabot passé sous la pénétration', () => {
    // 4 cartes pour 4 cartes à distribuer : dès la deuxième, le seuil (plancher de 4) est franchi.
    const thin = rigShoe(emptyState(rng, 1), [
      card('2', 0),
      card('3', 1),
      card('4', 2),
      card('5', 3),
    ]);
    const state = deal(STAKE, rng, thin);
    expect(state.decks).toBe(1);
    expect(state.capacity).toBe(52);
    expect(state.freshShoe).toBe(true);
    expect(state.shoe.length).toBeLessThan(52);
  });

  it('expose le total de la main active', () => {
    expect(activeHandValue(dealt(['10', '6'], ['9', '2'])).total).toBe(16);
  });
});
