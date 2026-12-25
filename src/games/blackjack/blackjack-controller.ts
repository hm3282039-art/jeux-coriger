import { chips, type Chips } from '../../core/money/chips';
import type { CasinoSession, RoundTicket } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import { GameActionError, readAt } from '../../core/utils/guards';
import { defaultStake, snapStake, type BetLimits, type GameDescriptor } from '../game-contract';
import { BLACKJACK, BJ_RULES } from './config';
import { cardValue, runningCount, trueCount, type Card } from './deck';
import {
  activeHandValue,
  deal,
  double,
  emptyState,
  hit,
  legalActions,
  nextRound,
  playDealer,
  settle,
  showingPair,
  split,
  stand,
  type BlackjackState,
} from './engine';
import { handValue } from './hand';
import { MOVE_LABEL, moveSentence, suggest, type Move } from './strategy';

/** Actions réellement cliquables : celles que les règles autorisent ET que le solde permet. */
export interface EnabledActions {
  readonly canHit: boolean;
  readonly canStand: boolean;
  readonly canDouble: boolean;
  readonly canSplit: boolean;
}

export interface CoachTip {
  readonly move: Move;
  readonly label: string;
  readonly sentence: string;
}

/**
 * Contrôleur de la Table Noire.
 *
 * Il possède la machine à états et le ticket de caisse du tour en cours, et traduit les règles en
 * boutons activables. Flux d'argent strict :
 *   `deal` ouvre le ticket → `double` / `split` l'étendent → `finish` le solde.
 * Si la vue est détruite en pleine main (changement d'écran), `finish` est appelé : le croupier
 * joue et la main est réglée. On ne peut ni s'enfuir avec une mise, ni la laisser en suspens.
 */
export class BlackjackController {
  private state: BlackjackState;
  private ticket: RoundTicket | null = null;
  private stake: Chips;
  private coachOn = true;

  constructor(
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
  ) {
    this.state = emptyState(session.randomness);
    this.stake = defaultStake(this.limits, session.balance);
  }

  readonly descriptor: GameDescriptor = {
    id: BLACKJACK.id,
    name: BLACKJACK.name,
    tagline: BLACKJACK.tagline,
    limits: { min: BJ_RULES.minBet, max: BJ_RULES.maxBet, steps: BJ_RULES.betSteps },
    theoreticalRtp: null,
    rtpBasis: 'strategy-dependent',
    rtpNote:
      'Pas de RTP exact ici : il dépend de tes décisions. Mesuré 98,7 % sur 60 000 tours en ' +
      'appliquant la stratégie de base (6 jeux, croupier S17, blackjack payé 3:2).',
    glyph: '♠ ♥',
    family: 'tables',
    howToPlay: [
      'Vise 21 sans dépasser, et bats la main du croupier.',
      "Tirer une carte, rester, doubler sur les deux premières, partager une paire : c'est tout.",
      "Le blackjack naturel paie 3:2, le croupier se plante sur 17, et la première de sûreté n'existe pas ici.",
      "L'avantage dépend de tes décisions, pas du hasard : la table affiche donc la stratégie de base plutôt qu'un faux pourcentage.",
    ],
  };

  get limits(): BetLimits {
    return { min: BJ_RULES.minBet, max: BJ_RULES.maxBet, steps: BJ_RULES.betSteps };
  }

  get view(): BlackjackState {
    return this.state;
  }

  get inRound(): boolean {
    return this.ticket !== null;
  }

  get rules(): BlackjackRulesView {
    return BJ_RULES;
  }

  get nextStake(): Chips {
    return this.stake;
  }

  setStake(amount: Chips): Chips {
    this.stake = snapStake(this.limits, amount, this.session.balance);
    this.events.emit('ui:sound', 'chip');
    return this.stake;
  }

  /** Boutons : règles ∩ solde. */
  get actions(): EnabledActions {
    const legal = legalActions(this.state);
    const hand = this.state.hands[this.state.active];
    const needs = hand === undefined ? chips(0) : hand.stake;
    const payable = this.session.balance >= needs;
    return {
      canHit: legal.canHit,
      canStand: legal.canStand,
      canDouble: legal.canDouble && payable,
      canSplit: legal.canSplit && payable,
    };
  }

  /** Total de la main active (0 hors donne). */
  get total(): number {
    if (this.state.hands.length === 0) return 0;
    return activeHandValue(this.state).total;
  }

  /** Suivi du sabot pour le panneau coach. */
  get count(): { running: number; true: number; decksLeft: number } {
    return {
      running: runningCount(this.state.shoe),
      true: trueCount(this.state.shoe),
      decksLeft: Math.round((this.state.shoe.length / 52) * 10) / 10,
    };
  }

  /** Conseil de stratégie de base ; `null` dès qu'on n'est plus à la main du joueur. */
  get tip(): CoachTip | null {
    if (!this.coachOn || this.state.phase !== 'player') return null;

    const hand = this.state.hands[this.state.active];
    const up = readAt(this.state.dealer, 0, 'main du croupier');
    if (hand === undefined) return null;

    const legal = legalActions(this.state);
    const payable = this.session.balance >= hand.stake;
    const move = suggest(hand.cards, up, {
      canDouble: legal.canDouble && payable,
      canSplit: legal.canSplit && payable,
    });
    const total = handValue(hand.cards).total;

    return {
      move,
      label: MOVE_LABEL[move],
      sentence: moveSentence(move, total, cardValue(up.rank)),
    };
  }

  toggleCoach(): boolean {
    this.coachOn = !this.coachOn;
    return this.coachOn;
  }

  get showsPair(): boolean {
    return showingPair(this.state);
  }

  deal(): void {
    if (this.ticket !== null) throw new GameActionError('Une main est déjà engagée.');

    const stake = chips(Math.min(Number(this.stake), Number(this.session.balance)));
    const ticket = this.session.openRound(BLACKJACK.id, stake, `Mise · ${BLACKJACK.name}`);
    this.ticket = ticket;

    try {
      this.state = deal(stake, this.session.randomness, this.state);
    } catch (error) {
      this.ticket = null;
      this.session.abandon(ticket, 'distribution impossible');
      throw error;
    }

    this.events.emit('ui:sound', 'deal');
    // Blackjack du croupier ou 21 immédiat : le joueur n'a rien à décider.
    if (this.state.phase === 'dealer') this.finish();
  }

  play(move: Move): void {
    const rng = this.session.randomness;

    switch (move) {
      case 'hit': {
        this.state = hit(this.state, rng);
        this.events.emit('ui:sound', 'deal');
        this.checkDealer();
        return;
      }
      case 'stand': {
        this.state = stand(this.state);
        this.checkDealer();
        return;
      }
      case 'double': {
        const ticket = this.requireTicket();
        const outcome = double(this.state, rng);
        this.state = outcome.state;
        this.session.extend(ticket, outcome.extra, 'Double');
        this.events.emit('ui:sound', 'chip');
        this.checkDealer();
        return;
      }
      case 'split': {
        const ticket = this.requireTicket();
        const outcome = split(this.state, rng);
        this.state = outcome.state;
        this.session.extend(ticket, outcome.extra, 'Séparation');
        this.events.emit('ui:sound', 'chip');
        return;
      }
    }
  }

  /** Révèle la carte cachée, fait jouer le croupier, solde la main et la cagnotte. */
  finish(): void {
    const ticket = this.ticket;
    if (ticket === null || this.state.phase === 'payout') return;

    const settled = settle(playDealer(this.state, this.session.randomness));
    const outcome = settled.outcome;
    if (outcome === null) throw new GameActionError('Résultat de main absent à la clôture.');

    this.state = settled;
    this.session.closeRound(ticket, outcome.payout, outcome.headline);
    this.ticket = null;

    this.events.emit(
      'ui:sound',
      outcome.verdict === 1 ? 'win' : outcome.verdict === 0 ? 'chip' : 'lose',
    );
    const delta = Number(outcome.payout) - Number(ticket.stake);
    this.events.emit('ui:toast', {
      message: delta > 0 ? `${outcome.headline} · +${delta}` : outcome.headline,
      tone: outcome.verdict === 1 ? 'good' : outcome.verdict === 0 ? 'info' : 'bad',
    });
  }

  /** Donne suivante : la table se vide, le sabot garde sa place. */
  newRound(): void {
    this.finish();
    this.state = nextRound(this.state);
  }

  /** État complet, pratique pour rejouer une donne depuis la console. */
  debugState(): BlackjackState {
    return this.state;
  }

  /** Cartes du croupier, la seconde restant masquée tant que `holeRevealed` est faux. */
  get dealerCards(): readonly Card[] {
    return this.state.dealer;
  }

  private checkDealer(): void {
    if (this.state.phase === 'dealer') this.finish();
  }

  private requireTicket(): RoundTicket {
    const ticket = this.ticket;
    if (ticket === null) throw new GameActionError('Aucune mise engagée.');
    return ticket;
  }
}

/** Vue en lecture des règles, pour l'écran « Règles » de la table. */
type BlackjackRulesView = Pick<
  typeof BJ_RULES,
  | 'decks'
  | 'dealerStandsOnSoft17'
  | 'doubleOnAnyTwo'
  | 'doubleAfterSplit'
  | 'splitAcesGetOneCard'
  | 'maxHands'
  | 'blackjackMultiplier'
>;
