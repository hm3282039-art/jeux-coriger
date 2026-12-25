import { chips, type Chips } from '../../core/money/chips';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { CasinoSession, RoundTicket } from '../../core/session/casino-session';
import { GameActionError } from '../../core/utils/guards';
import { type Card } from '../../core/cards/deck';
import { defaultStake, snapStake, type BetLimits, type GameDescriptor } from '../game-contract';
import { VIDEO_POKER, type HandResult } from './config';
import { deal, draw, emptyState, newShoe, payoutFor, type PokerState } from './engine';
import { analyticHandTable } from './odds';
import { advise, suggestHold } from './strategy';
import { measurementReady, measuredResult, type SimulationResult } from './simulate';

/**
 * Contrôleur du Comptoir Poker.
 *
 * Trois états : `betting` (on choisit sa mise), `drawing` (on choisit ses cartes), `settled` (la
 * main est payée). L'argent n'est engagé qu'à la donne, jamais au moment du changement — une main
 * commencée doit être finie, c'est `finishHand` qui solde le ticket.
 *
 * Si la vue est détruite entre la donne et le changement, `destroy` change les cinq cartes non
 * gardées et règle le compte : on ne peut pas partir avec une main en cours.
 */

export interface PokerSnapshot {
  readonly state: PokerState;
  readonly stake: Chips;
  readonly hands: number;
  readonly coachOn: boolean;
  readonly advice: ReturnType<typeof advise> | null;
}

export class VideoPokerController {
  private state: PokerState;
  private shoe: Card[];
  private stake: Chips;
  private hands = 0;
  private ticket: RoundTicket | null = null;
  private coachOn = true;

  constructor(
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
  ) {
    this.shoe = newShoe(session.randomness);
    this.state = emptyState();
    this.stake = defaultStake(this.limits, session.balance);
  }

  readonly descriptor: GameDescriptor = {
    id: VIDEO_POKER.id,
    name: VIDEO_POKER.name,
    tagline: VIDEO_POKER.tagline,
    limits: { min: VIDEO_POKER.minBet, max: VIDEO_POKER.maxBet, steps: VIDEO_POKER.betSteps },
    // Aucun chiffre unique n'est honnête ici : le retour dépend des retenues du joueur.
    theoreticalRtp: null,
    rtpBasis: 'strategy-dependent',
    // Accesseur et non valeur : la mesure coûte environ une seconde. Le descripteur est lu dès
    // le hall, donc il ne doit jamais la déclencher lui-même : il annonce « en cours » tant que la
    // vue ne l'a pas lancée en différé via `warmMeasurement()`.
    get rtpNote(): string {
      if (!measurementReady()) {
        return (
          'Paytable 9/6 : jouée parfaitement, elle rend environ 98 % (99,54 % avec le bonus royal de la ' +
          'mise maximale). Le retour du coach simplifié de cette table est mesuré après ouverture de la table.'
        );
      }
      const measure = measuredResult();
      return (
        'Paytable 9/6 : jouée parfaitement, elle rend environ 98 % (99,54 % avec le bonus royal de la ' +
        'mise maximale). Le coach de cette table, volontairement simplifié, a été mesuré à ' +
        `${measure.rtp} % sur ${measure.hands.toLocaleString('fr-FR')} mains (±${measure.standardError}).`
      );
    },
    glyph: '♠ ♥ ♦ ♣',
    family: 'tables',
    howToPlay: [
      'Cinq cartes sont distribuées. Tu gardes celles que tu veux, le croupier remplace les autres.',
      'Une paire de valets ou mieux paie. Une paire de dix ne paie pas : c’est LA règle qui change tout.',
      'Clique une carte pour la retenir : elle reste encadrée pendant le changement.',
      'Le retour dépend uniquement de tes retenues. Le coach affiche la décision recommandée, pas une promesse.',
    ],
  };

  get limits(): BetLimits {
    return this.descriptor.limits;
  }

  get snapshot(): PokerSnapshot {
    return {
      state: this.state,
      stake: this.stake,
      hands: this.hands,
      coachOn: this.coachOn,
      advice: this.state.phase === 'drawing' && this.coachOn ? advise(this.state.hand) : null,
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

  get playing(): boolean {
    return this.state.phase === 'drawing';
  }

  /** Distribue : c'est ici que l'argent est engagé. */
  dealHand(): void {
    if (this.state.phase === 'drawing') throw new GameActionError('Une main est déjà en cours.');
    const stake = chips(Math.min(Number(this.stake), Number(this.session.balance)));
    if (stake < this.limits.min)
      throw new GameActionError('Solde insuffisant pour la mise minimale.');

    this.ticket = this.session.openRound(VIDEO_POKER.id, stake, `Donne · ${VIDEO_POKER.name}`);
    if (this.shoe.length < 5) this.shoe = newShoe(this.session.randomness);

    const dealt = deal(this.shoe);
    this.shoe = dealt.shoe;
    this.state = dealt.state;
    this.events.emit('ui:sound', 'deal');
  }

  toggleHold(index: number): void {
    if (this.state.phase !== 'drawing') return;
    this.state = { ...this.state, held: suggestToggle(this.state, index) };
    this.events.emit('ui:sound', 'chip');
  }

  /** Applique la recommandation du coach. */
  applyCoach(): void {
    if (this.state.phase !== 'drawing') return;
    this.state = { ...this.state, held: suggestHold(this.state.hand) };
  }

  /** Change les cartes non gardées et solde le tour. */
  drawAndSettle(): HandResult {
    if (this.state.phase !== 'drawing' || this.ticket === null) {
      throw new GameActionError('Aucune main à changer.');
    }

    const played = draw(this.state);
    this.shoe = played.shoe;
    this.state = played.state;

    const result = played.state.result;
    if (result === null) throw new GameActionError('Main non évaluée.');

    const payout = payoutFor(result, this.ticket.stake);
    this.session.closeRound(this.ticket, payout, result.label);
    this.ticket = null;
    this.hands += 1;

    if (result.multiplier > 0) {
      const big = result.multiplier >= 25;
      this.events.emit('ui:sound', big ? 'big-win' : 'win');
      this.events.emit('ui:toast', {
        message: `${result.label} · +${Number(payout) - Number(this.stake)}`,
        tone: big ? 'gold' : 'good',
      });
    } else {
      this.events.emit('ui:sound', 'lose');
    }
    return result;
  }

  setCoach(on: boolean): void {
    this.coachOn = on;
  }

  /**
   * Chances affichées sur la table. Version analytique : la vue se monte instantanément, et le
   * test `video-poker-odds.test.ts` exige qu'elle concorde avec le dénombrement complet.
   */
  get chances() {
    return analyticHandTable();
  }

  /** Vrai quand l'échantillon de mesure est déjà calculé (voir `warmMeasurement`). */
  get measured(): boolean {
    return measurementReady();
  }

  get measurement(): SimulationResult {
    return measuredResult();
  }

  /** Lance la mesure. Volontairement séparé de l'affichage : 30 000 mains prennent ~1 seconde. */
  warmMeasurement(): void {
    measuredResult();
  }

  destroy(): void {
    if (this.state.phase === 'drawing') {
      try {
        this.drawAndSettle();
      } catch (error) {
        if (this.ticket !== null && error instanceof GameActionError) {
          this.session.abandon(this.ticket, 'Table de poker quittée');
          this.ticket = null;
        }
      }
    }
  }
}

function suggestToggle(state: PokerState, index: number): readonly boolean[] {
  return state.held.map((value, i) => (i === index ? !value : value));
}
