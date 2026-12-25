import { chips, type Chips } from '../../core/money/chips';
import type { RandomSource } from '../../core/rng/random-source';
import { GameActionError, readAt } from '../../core/utils/guards';
import type { RoundOutcome } from '../game-contract';
import { BJ_RULES, blackjackReturn, type BlackjackRules } from './config';
import { buildShoe, shoeCapacity, shouldReplenish, takeTop, type Card } from './deck';
import { availableActions, handValue, isPair, closesAfterOneCard, type HandValue } from './hand';

/**
 * Machine à états du blackjack.
 *
 * Fonctions pures : chacune reçoit un état et en renvoie un nouveau. Elles ignorent tout de la
 * cagnotte et du DOM ; seul le contrôleur (`blackjack-controller.ts`) parle à la `CasinoSession`.
 * Conséquence : une donne se rejoue à partir de sa graine, et un test peut imposer un sabot
 * tronqué (`rig`) pour vérifier une règle précise carte par carte.
 *
 * Déroulé : betting -> deal -> (hit | stand | double | split)* -> dealer -> payout
 */

export type Phase = 'betting' | 'player' | 'dealer' | 'payout';
export type HandVerdict = 'blackjack' | 'win' | 'push' | 'loss' | 'bust';

export interface PlayerHand {
  readonly cards: readonly Card[];
  readonly stake: Chips;
  readonly fromSplit: boolean;
  readonly doubled: boolean;
  readonly done: boolean;
  readonly verdict: HandVerdict | null;
}

export interface BlackjackState {
  readonly phase: Phase;
  readonly shoe: readonly Card[];
  /** Nombre de jeux dont la table est équipée. */
  readonly decks: number;
  /** Capacité d'origine du sabot : sert à calculer le seuil de réassort. */
  readonly capacity: number;
  readonly dealer: readonly Card[];
  readonly holeRevealed: boolean;
  readonly hands: readonly PlayerHand[];
  readonly active: number;
  readonly outcome: RoundOutcome | null;
  /** Sabot réassorti pendant ce tour : le coach remet son compte à zéro. */
  readonly freshShoe: boolean;
  readonly round: number;
}

/** Un sabot neuf, prêt à miser. */
export function emptyState(rng: RandomSource, decks: number = BJ_RULES.decks): BlackjackState {
  const shoe = buildShoe(rng, decks);
  return {
    phase: 'betting',
    shoe,
    decks,
    capacity: shoe.length,
    dealer: [],
    holeRevealed: false,
    hands: [],
    active: 0,
    outcome: null,
    freshShoe: true,
    round: 0,
  };
}

/**
 * Sabot imposé, pour les tests et les rejouages : on garde l'ordre donné.
 * Le réassort n'intervient qu'une fois la pénétration atteinte.
 */
export function rigShoe(state: BlackjackState, cards: readonly Card[]): BlackjackState {
  return { ...state, shoe: [...cards], capacity: cards.length };
}

/** Distribution : `count` cartes, avec réassort automatique si le sabot se vide. */
function take(
  state: BlackjackState,
  rng: RandomSource,
  count: number,
): {
  cards: Card[];
  shoe: readonly Card[];
  capacity: number;
  reshuffled: boolean;
} {
  let shoe = state.shoe;
  let capacity = state.capacity;
  let reshuffled = false;
  const cards: Card[] = [];

  for (let i = 0; i < count; i += 1) {
    if (shouldReplenish(shoe.length, capacity)) {
      shoe = buildShoe(rng, state.decks);
      capacity = shoeCapacity(state.decks);
      reshuffled = true;
    }
    const event = takeTop(shoe);
    shoe = event.shoe;
    cards.push(event.card);
  }

  return { cards, shoe, capacity, reshuffled };
}

export function deal(stake: Chips, rng: RandomSource, base: BlackjackState): BlackjackState {
  if (base.phase !== 'betting') throw new GameActionError('Une main est déjà en cours.');
  if (stake < BJ_RULES.minBet || stake > BJ_RULES.maxBet) {
    throw new GameActionError(
      `Mise hors limites [${BJ_RULES.minBet}, ${BJ_RULES.maxBet}] : ${stake}.`,
    );
  }

  // Ordre réel d'une table : joueur, croupier (découverte), joueur, croupier (cachée).
  const draw = take(base, rng, 4);
  const [playerOne, dealerUp, playerTwo, dealerHole] = draw.cards as [Card, Card, Card, Card];

  const hand: PlayerHand = {
    cards: [playerOne, playerTwo],
    stake,
    fromSplit: false,
    doubled: false,
    done: false,
    verdict: null,
  };

  const state: BlackjackState = {
    ...base,
    phase: 'player',
    shoe: draw.shoe,
    capacity: draw.capacity,
    dealer: [dealerUp, dealerHole],
    holeRevealed: false,
    hands: [hand],
    active: 0,
    outcome: null,
    freshShoe: draw.reshuffled,
    round: base.round + 1,
  };

  // Règle « peek » : le croupier regarde sa carte cachée avant que le joueur ne décide.
  // Si elle fait blackjack, personne ne joue — seules les égalités sont rendues.
  if (handValue(state.dealer).blackjack) {
    return { ...closeHands(state), holeRevealed: true, phase: 'dealer' };
  }

  return autoClose(state);
}

/** Carte du dessus vers la main active. */
export function hit(state: BlackjackState, rng: RandomSource): BlackjackState {
  const hand = requireActive(state);
  if (!legalActions(state).canHit)
    throw new GameActionError('Toucher est interdit sur cette main.');

  const draw = take(state, rng, 1);
  const cards = [...hand.cards, readAt(draw.cards, 0, 'carte tirée')];
  const next: BlackjackState = {
    ...replaceActive(state, { ...hand, cards, done: shouldClose(cards, hand) }),
    shoe: draw.shoe,
    capacity: draw.capacity,
  };
  return advance(next, draw.reshuffled);
}

export function stand(state: BlackjackState): BlackjackState {
  const hand = requireActive(state);
  if (!legalActions(state).canStand)
    throw new GameActionError('Rester est interdit sur cette main.');
  return advance(replaceActive(state, { ...hand, done: true }), false);
}

/** Doubler : la mise double, une seule carte arrive, la main se ferme. */
export function double(
  state: BlackjackState,
  rng: RandomSource,
): { state: BlackjackState; extra: Chips } {
  const hand = requireActive(state);
  if (!legalActions(state).canDouble)
    throw new GameActionError('Le double est interdit sur cette main.');

  const draw = take(state, rng, 1);
  const extra = hand.stake;
  const next: BlackjackState = {
    ...replaceActive(state, {
      ...hand,
      cards: [...hand.cards, readAt(draw.cards, 0, 'carte tirée')],
      stake: chips(hand.stake * 2),
      doubled: true,
      done: true,
    }),
    shoe: draw.shoe,
    capacity: draw.capacity,
  };
  return { state: advance(next, draw.reshuffled), extra };
}

/** Séparer une paire : deux mains autonomes, chacune avec sa mise. */
export function split(
  state: BlackjackState,
  rng: RandomSource,
): { state: BlackjackState; extra: Chips } {
  const hand = requireActive(state);
  if (!legalActions(state).canSplit)
    throw new GameActionError('La séparation est interdite sur cette main.');

  const first = readAt(hand.cards, 0, 'main');
  const second = readAt(hand.cards, 1, 'main');
  const draw = take(state, rng, 2);
  const leftCard = readAt(draw.cards, 0, 'carte gauche');
  const rightCard = readAt(draw.cards, 1, 'carte droite');

  const left: PlayerHand = {
    cards: [first, leftCard],
    stake: hand.stake,
    fromSplit: true,
    doubled: false,
    done: closesAfterOneCard(hand.cards, true),
    verdict: null,
  };
  const right: PlayerHand = {
    cards: [second, rightCard],
    stake: hand.stake,
    fromSplit: true,
    doubled: false,
    done: closesAfterOneCard(hand.cards, true),
    verdict: null,
  };

  const hands = [
    ...state.hands.slice(0, state.active),
    left,
    right,
    ...state.hands.slice(state.active + 1),
  ];
  const next: BlackjackState = {
    ...state,
    hands,
    shoe: draw.shoe,
    capacity: draw.capacity,
    freshShoe: state.freshShoe || draw.reshuffled,
  };
  return { state: advance(next, false), extra: hand.stake };
}

export function revealHole(state: BlackjackState): BlackjackState {
  return { ...state, holeRevealed: true, phase: 'dealer' };
}

/**
 * Le croupier tire selon la règle de la table.
 *
 * @param rules S17 par défaut (planté sur 17 soft). Passer `{ dealerStandsOnSoft17: false }`
 *              rejoue une table « H17 », un peu plus dure pour le joueur : la règle est injectable
 *              pour qu'on puisse tester les deux branches.
 */
export function playDealer(
  state: BlackjackState,
  rng: RandomSource,
  rules: Pick<BlackjackRules, 'dealerStandsOnSoft17'> = BJ_RULES,
): BlackjackState {
  const opened = state.holeRevealed ? state : revealHole(state);
  let working: BlackjackState = opened;

  // Garde-fou : 12 itérations couvrent largement la pire combinaison atteignable.
  for (let guard = 0; guard < 12; guard += 1) {
    const value = handValue(working.dealer);
    if (value.bust || value.total > 17) break;
    if (value.total === 17 && (value.soft ? rules.dealerStandsOnSoft17 : true)) break;

    const draw = take(working, rng, 1);
    working = {
      ...working,
      dealer: [...working.dealer, readAt(draw.cards, 0, 'carte croupier')],
      shoe: draw.shoe,
      capacity: draw.capacity,
      freshShoe: working.freshShoe || draw.reshuffled,
    };
  }

  return working;
}

/** Clôture : verdict main par main, payout agrégé, résumé lisible. */
export function settle(state: BlackjackState): BlackjackState {
  const dealer = handValue(state.dealer);
  let payout = chips(0);
  let totalStake = chips(0);
  const details: string[] = [];

  const hands = state.hands.map((hand, index) => {
    const value = handValue(hand.cards);
    const verdict = verdictFor(hand, value, dealer);
    payout = chips(payout + returnFor(hand, verdict));
    totalStake = chips(totalStake + hand.stake);
    const tag = state.hands.length > 1 ? `Main ${index + 1}` : 'Main';
    details.push(
      `${tag} · ${value.total}${value.soft ? ' soft' : ''} — ${describeVerdict(verdict)}`,
    );
    return { ...hand, verdict };
  });

  const net = payout - totalStake;

  return {
    ...state,
    hands,
    phase: 'payout',
    outcome: {
      stake: totalStake,
      payout,
      headline: headlineFor(hands, dealer, net),
      details,
      verdict: net > 0 ? 1 : net === 0 ? 0 : -1,
    },
  };
}

/** Donne suivante : la table se vide, le sabot garde sa place. */
export function nextRound(state: BlackjackState): BlackjackState {
  return {
    ...state,
    phase: 'betting',
    dealer: [],
    holeRevealed: false,
    hands: [],
    active: 0,
    outcome: null,
    freshShoe: false,
  };
}

/** Actions autorisées par les règles sur la main active (le solde est vérifié ailleurs). */
export type LegalActions = ReturnType<typeof availableActions>;

export function legalActions(state: BlackjackState): LegalActions {
  if (state.phase !== 'player') {
    return { canHit: false, canStand: false, canDouble: false, canSplit: false };
  }
  const hand = readAt(state.hands, state.active, 'mains du joueur');
  return availableActions(hand.cards, { handsInPlay: state.hands.length });
}

/** Ce que montre la main active. */
export function activeHandValue(state: BlackjackState): HandValue {
  const hand = readAt(state.hands, state.active, 'mains du joueur');
  return handValue(hand.cards);
}

/** La main active montre-t-elle une paire ? (allume le bouton « Séparer ») */
export function showingPair(state: BlackjackState): boolean {
  const hand = state.hands[state.active];
  return hand !== undefined && isPair(hand.cards);
}

/* ------------------------------------------------------------------ */
/* Internes                                                            */
/* ------------------------------------------------------------------ */

function verdictFor(hand: PlayerHand, value: HandValue, dealer: HandValue): HandVerdict {
  if (value.bust) return 'bust';
  const natural = value.blackjack && !hand.fromSplit;
  if (natural) return dealer.blackjack ? 'push' : 'blackjack';
  if (dealer.blackjack) return 'loss';
  if (dealer.bust) return 'win';
  if (value.total > dealer.total) return 'win';
  if (value.total === dealer.total) return 'push';
  return 'loss';
}

function returnFor(hand: PlayerHand, verdict: HandVerdict): Chips {
  switch (verdict) {
    case 'blackjack':
      return blackjackReturn(hand.stake);
    case 'win':
      return chips(hand.stake * 2);
    case 'push':
      return hand.stake;
    case 'loss':
    case 'bust':
      return chips(0);
  }
}

function describeVerdict(verdict: HandVerdict): string {
  switch (verdict) {
    case 'blackjack':
      return 'blackjack, payé 3:2';
    case 'win':
      return 'gagnée';
    case 'push':
      return 'égalité, mise rendue';
    case 'loss':
      return 'perdue';
    case 'bust':
      return 'sautée';
  }
}

function headlineFor(hands: readonly PlayerHand[], dealer: HandValue, net: number): string {
  const dealerText = `croupier ${dealer.total}${dealer.bust ? ', sauté' : ''}`;
  const verdict = hands[0]?.verdict;

  if (hands.length <= 1) {
    if (verdict === 'blackjack') return `Blackjack ! ${dealerText}`;
    if (net > 0) return `Main gagnée · ${dealerText}`;
    if (net === 0) return `Égalité · ${dealerText}`;
    return `Main perdue · ${dealerText}`;
  }

  const won = hands.filter((hand) => hand.verdict === 'win' || hand.verdict === 'blackjack').length;
  return `${won}/${hands.length} mains gagnées · ${dealerText}`;
}

function requireActive(state: BlackjackState): PlayerHand {
  if (state.phase !== 'player') throw new GameActionError('Aucune main en cours.');
  const hand = readAt(state.hands, state.active, 'mains du joueur');
  if (hand.done) throw new GameActionError('Cette main est déjà jouée.');
  return hand;
}

function replaceActive(state: BlackjackState, hand: PlayerHand): BlackjackState {
  return {
    ...state,
    hands: state.hands.map((candidate, index) => (index === state.active ? hand : candidate)),
  };
}

/** Main fermée : on passe à la suivante, sinon on tourne vers le croupier. */
function advance(state: BlackjackState, reshuffled: boolean): BlackjackState {
  const withFlag = { ...state, freshShoe: state.freshShoe || reshuffled };
  const active = readAt(withFlag.hands, withFlag.active, 'mains du joueur');
  if (!active.done) return withFlag;

  const next = withFlag.hands.findIndex((hand, index) => index > withFlag.active && !hand.done);
  if (next === -1) return { ...withFlag, phase: 'dealer' };
  return { ...withFlag, active: next };
}

/**
 * Une main se ferme sans décision du joueur quand elle est morte (saut), parfaite (21) ou
 * condamnée par la règle des as séparés. Oublier le cas « saut » laisse le joueur cliquer sur une
 * main perdue : c'est exactement le bug que couvre le test « tire jusqu'au saut ».
 */
function shouldClose(cards: readonly Card[], hand: PlayerHand): boolean {
  const value = handValue(cards);
  return value.bust || value.total === 21 || closesAfterOneCard(hand.cards, hand.fromSplit);
}

/** 21 immédiat dès la donne ou as séparé : la main se ferme sans attendre le joueur. */
function autoClose(state: BlackjackState): BlackjackState {
  const hand = readAt(state.hands, state.active, 'mains du joueur');
  if (!shouldClose(hand.cards, hand)) return state;
  return advance(replaceActive(state, { ...hand, done: true }), false);
}

function closeHands(state: BlackjackState): BlackjackState {
  return { ...state, hands: state.hands.map((hand) => ({ ...hand, done: true })), active: 0 };
}
