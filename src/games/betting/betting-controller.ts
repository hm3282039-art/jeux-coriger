import { chips, type Chips } from '../../core/money/chips';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { CasinoSession } from '../../core/session/casino-session';
import { GameActionError } from '../../core/utils/guards';
import { defaultStake, snapStake, type BetLimits, type GameDescriptor } from '../game-contract';
import { BOOK_MARGIN, FIXTURES, type Fixture, type SelectionId } from './fixtures';
import { overround, priceFor, quoteParlay, type ParlayQuote } from './odds';
import {
  buildTicket,
  settleTicket,
  singleBetRtp,
  type PlacedTicket,
  type TicketOutcome,
} from './engine';

/**
 * Contrôleur du Paris Ligue 1.
 *
 * Un bulletin, des jambes, une validation. Le tirage des résultats est instantané côté moteur —
 * aucune « rencontre en cours » fictive ne doit laisser croire à un événement réel en train de se
 * jouer. La vue peut dérouler les jambes une par une pour le suspense, mais le verdict est déjà pris.
 */

export interface SlipEntry {
  readonly fixtureId: string;
  readonly selectionId: SelectionId;
}

export interface BettingSnapshot {
  readonly fixtures: readonly Fixture[];
  readonly slip: readonly SlipEntry[];
  readonly quote: ParlayQuote;
  readonly stake: Chips;
  readonly last: TicketOutcome | null;
  readonly tickets: number;
  readonly staked: Chips;
  readonly returned: Chips;
}

export const BETTING = {
  id: 'betting',
  name: 'Paris Ligue 1',
  tagline: 'Le football français en jetons : cotes 1-N-2 calculées, journée simulée.',
  minBet: chips(10),
  maxBet: chips(500),
  betSteps: [10, 25, 50, 100, 250, 500].map((value) => chips(value)),
} as const;

export class BettingController {
  private slip: SlipEntry[] = [];
  private stake: Chips;
  private last: TicketOutcome | null = null;
  private tickets = 0;
  private totalStaked: Chips = chips(0);
  private totalReturned: Chips = chips(0);

  constructor(
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
  ) {
    this.stake = defaultStake(this.limits, session.balance);
  }

  readonly descriptor: GameDescriptor = {
    id: BETTING.id,
    name: BETTING.name,
    tagline: BETTING.tagline,
    limits: { min: BETTING.minBet, max: BETTING.maxBet, steps: BETTING.betSteps },
    theoreticalRtp: singleBetRtp(),
    rtpBasis: 'constructed',
    rtpNote: `Sur une jambe, le retour est de ${singleBetRtp()} % : c’est 1 / 1,08, la marge de ${Math.round(
      BOOK_MARGIN * 100,
    )} % appliquée à chaque cote. Ajoute une jambe, et le retour est de nouveau multiplié par 0,926.`,
    glyph: '⚽',
    family: 'paris',
    howToPlay: [
      'Neuf matchs de Ligue 1, du vendredi au Classique : clique 1, N ou 2 pour ajouter la cote à ton coupon.',
      'Les clubs portent leurs vraies couleurs (blasons recréés, pas les logos officiels), mais la journée est simulée : aucun vrai match, aucun vrai pari.',
      'Le résultat est tiré dans les probabilités annoncées : personne, ni toi ni la table, ne détient d’information.',
      'Un combiné multiplie les cotes et divise le retour. Le coupon affiche les deux avant validation.',
    ],
  };

  get limits(): BetLimits {
    return this.descriptor.limits;
  }

  get snapshot(): BettingSnapshot {
    return {
      fixtures: FIXTURES,
      slip: [...this.slip],
      quote: this.quote(),
      stake: this.stake,
      last: this.last,
      tickets: this.tickets,
      staked: this.totalStaked,
      returned: this.totalReturned,
    };
  }

  get nextStake(): Chips {
    return this.stake;
  }

  setStake(amount: Chips): Chips {
    this.stake = snapStake(this.limits, amount, this.session.balance);
    this.events.emit('ui:sound', 'chip');
    return this.stake;
  }

  /** Une seule sélection par épreuve : cliquer une seconde fois sur la même épreuve remplace l'avis. */
  toggle(fixtureId: string, selectionId: SelectionId): void {
    const existing = this.slip.find((entry) => entry.fixtureId === fixtureId);
    if (existing?.selectionId === selectionId) {
      this.slip = this.slip.filter((entry) => entry.fixtureId !== fixtureId);
    } else if (existing !== undefined) {
      this.slip = this.slip.map((entry) =>
        entry.fixtureId === fixtureId ? { fixtureId, selectionId } : entry,
      );
    } else {
      if (this.slip.length >= 6) throw new GameActionError('Six jambes maximum sur un bulletin.');
      this.slip = [...this.slip, { fixtureId, selectionId }];
    }
    this.events.emit('ui:sound', 'chip');
  }

  clearSlip(): void {
    this.slip = [];
  }

  price(fixtureId: string, selectionId: SelectionId) {
    const fixture = FIXTURES.find((entry) => entry.id === fixtureId);
    const selection = fixture?.selections.find((entry) => entry.id === selectionId);
    if (fixture === undefined || selection === undefined) return null;
    return priceFor(fixture, selection);
  }

  overroundFor(fixtureId: string): number {
    const fixture = FIXTURES.find((entry) => entry.id === fixtureId);
    return fixture === undefined ? 0 : overround(fixture);
  }

  /** Cote du bulletin, probabilités et retour attendu — les trois chiffres avant de valider. */
  quote(): ParlayQuote {
    return quoteParlay(FIXTURES, this.slip);
  }

  /** Valide le bulletin : débit, tirage, crédit, journal. */
  place(): TicketOutcome {
    if (this.slip.length === 0) throw new GameActionError('Bulletin vide.');
    const stake = chips(Math.min(Number(this.stake), Number(this.session.balance)));
    if (stake < this.limits.min) throw new GameActionError('Mise minimale non atteinte.');

    const ticket: PlacedTicket = buildTicket(FIXTURES, this.slip, stake);
    const round = this.session.openRound(
      BETTING.id,
      stake,
      ticket.legs.length === 1 ? 'Pari simple' : `Combiné ${ticket.legs.length} jambes`,
    );
    const outcome = settleTicket(ticket, FIXTURES, this.session.randomness);
    this.session.closeRound(
      round,
      outcome.payout,
      outcome.won ? 'Ticket gagnant' : 'Ticket perdant',
    );

    this.last = outcome;
    this.tickets += 1;
    this.totalStaked = chips(Number(this.totalStaked) + Number(stake));
    this.totalReturned = chips(Number(this.totalReturned) + Number(outcome.payout));
    this.slip = [];

    this.events.emit('ui:sound', outcome.won ? 'win' : 'lose');
    this.events.emit('ui:toast', {
      message: outcome.won
        ? `Ticket gagnant · +${Number(outcome.payout) - Number(stake)}`
        : 'Ticket perdant',
      tone: outcome.won ? 'good' : 'bad',
    });
    return outcome;
  }

  destroy(): void {
    // Aucun ticket ne survit à la table : tout est réglé dans `place`.
  }
}
