import { chips, type Chips } from '../../core/money/chips';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { CasinoSession, RoundTicket } from '../../core/session/casino-session';
import { GameActionError } from '../../core/utils/guards';
import { defaultStake, snapStake, type BetLimits, type GameDescriptor } from '../game-contract';
import { CRASH, expectedReturnFor, multiplierSeries, survivalAt, type CrashRound } from './config';
import { drawCrashPoint } from './engine';

/**
 * Contrôleur de l'Aviateur.
 *
 * Décision d'architecture, et elle est affichée au joueur : **le point de chute est tiré au moment
 * de la mise, pas pendant le vol.** Une table où le moteur choisit l'instant de la panne pendant que
 * tu hésites serait truquée, même honnête en apparence. Ici, la courbe n'est que le révélateur
 * d'un résultat déjà fixé — comme une carte à gratter dont on gratterait la surface lentement.
 *
 * Conséquence assumée : « attendre le bon moment » ne change rien. Ce que la vue doit apprendre au
 * joueur, c'est que seul le palier demandé compte, et son espérance est calculée dans `config.ts`.
 */

export type CrashPhase = 'idle' | 'flying' | 'landed';

export interface CrashSnapshot {
  readonly phase: CrashPhase;
  readonly stake: Chips;
  readonly round: CrashRound | null;
  readonly shown: number;
  readonly target: number;
  readonly autoCash: boolean;
  readonly lastResult: {
    readonly crashPoint: number;
    readonly multiplier: number;
    readonly payout: Chips;
    readonly won: boolean;
  } | null;
  readonly hands: number;
  readonly history: readonly number[];
}

export class CrashController {
  private stake: Chips;
  private round: CrashRound | null = null;
  private ticket: RoundTicket | null = null;
  private target = 2;
  private autoCash = false;
  private shown = 1;
  private raf = 0;
  private startedAt = 0;
  private hands = 0;
  private lastResult: CrashSnapshot['lastResult'] = null;
  private history: number[] = [];
  private phase: CrashPhase = 'idle';

  constructor(
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
  ) {
    this.stake = defaultStake(this.limits, session.balance);
  }

  readonly descriptor: GameDescriptor = {
    id: CRASH.id,
    name: CRASH.name,
    tagline: CRASH.tagline,
    limits: { min: CRASH.minBet, max: CRASH.maxBet, steps: CRASH.betSteps },
    theoreticalRtp: 99,
    rtpBasis: 'constructed',
    rtpNote:
      'La loi de chute est publique : un palier X est atteint avec une probabilité de 0,99/X. ' +
      'Le produit des deux fait 99 %, quel que soit X. Le moment de la coupure est tiré à la mise, ' +
      'jamais pendant le vol.',
    glyph: '⛰',
    family: 'mini',
    howToPlay: [
      'Tu mises, l’avion décolle, le multiplicateur grimpe : à toi de retirer avant la chute.',
      'Le point de chute est déjà tiré quand tu mises. Attendre ne change donc pas tes chances.',
      'Retirer à 2,00 × se produit une fois sur deux moins un centième : le calcul est affiché sur la table.',
      'Le retrait automatique n’est pas une stratégie : il exécute le même palier, sans hésitation.',
    ],
  };

  get limits(): BetLimits {
    return this.descriptor.limits;
  }

  get snapshot(): CrashSnapshot {
    return {
      phase: this.phase,
      stake: this.stake,
      round: this.round,
      shown: this.shown,
      target: this.target,
      autoCash: this.autoCash,
      lastResult: this.lastResult,
      hands: this.hands,
      history: [...this.history],
    };
  }

  get nextStake(): Chips {
    return this.stake;
  }

  setStake(amount: Chips): Chips {
    if (this.phase === 'flying') return this.stake;
    this.stake = snapStake(this.limits, amount, this.session.balance);
    this.events.emit('ui:sound', 'chip');
    return this.stake;
  }

  setTarget(value: number): void {
    this.target = Math.max(1.01, Math.min(CRASH.ceiling, value));
    this.events.emit('ui:sound', 'chip');
  }

  setAutoCash(on: boolean): void {
    this.autoCash = on;
  }

  /** Chance affichée à côté du palier courant. */
  get targetChance(): number {
    return Math.round(survivalAt(this.target) * 10_000) / 100;
  }

  get targetReturn(): number {
    return expectedReturnFor(this.target);
  }

  /** Décolle : le point de chute est fixé ici, et nulle part ailleurs. */
  launch(): void {
    if (this.phase === 'flying') throw new GameActionError('Un vol est en cours.');
    const stake = chips(Math.min(Number(this.stake), Number(this.session.balance)));
    if (stake < this.limits.min)
      throw new GameActionError('Solde insuffisant pour la mise minimale.');

    const crashPoint = drawCrashPoint(this.session.randomness);
    this.round = { crashPoint, startedAt: Date.now(), stake };
    this.ticket = this.session.openRound(CRASH.id, stake, `Décollage · ${CRASH.name}`);
    this.shown = 1;
    this.phase = 'flying';
    this.startedAt = performance.now();
    this.events.emit('ui:sound', 'spin');
    this.tick();
  }

  /** Retrait manuel : paye le multiplicateur affiché, s'il reste sous la chute. */
  cashOut(): Chips {
    if (this.phase !== 'flying' || this.round === null || this.ticket === null) {
      throw new GameActionError('Aucun vol en cours.');
    }
    // Tant que le vol court, `shown` est strictement sous la chute : on empoche ce qui est affiché.
    if (this.shown >= this.round.crashPoint)
      throw new GameActionError('Trop tard : l’avion est parti.');
    return this.settle(this.shown);
  }

  /** Boucle d'animation. La vue ne pilote rien : elle lit `shown`. */
  private tick(): void {
    this.raf = requestAnimationFrame(() => {
      if (this.phase !== 'flying' || this.round === null) return;
      const elapsed = (performance.now() - this.startedAt) / 1000;
      const series = multiplierSeries(elapsed);
      this.shown = Math.min(series, this.round.crashPoint);

      if (this.autoCash && this.shown >= this.target) {
        this.settle(Math.min(this.target, this.round.crashPoint));
        return;
      }
      if (this.shown >= this.round.crashPoint) {
        this.crash();
        return;
      }
      this.tick();
    });
  }

  private crash(): void {
    if (this.round === null) return;
    const crashPoint = this.round.crashPoint;
    this.settle(0, crashPoint);
    this.events.emit('ui:sound', 'lose');
    this.events.emit('ui:toast', { message: `Coup dur · ${crashPoint.toFixed(2)} ×`, tone: 'bad' });
  }

  private settle(multiplier: number, crashPoint = this.round?.crashPoint ?? multiplier): Chips {
    if (this.ticket === null || this.round === null) return chips(0);
    const payout = chips(Math.floor(Number(this.ticket.stake) * multiplier));
    this.session.closeRound(
      this.ticket,
      payout,
      multiplier > 0 ? `Retrait ${multiplier.toFixed(2)} ×` : 'Chute',
    );
    this.lastResult = {
      crashPoint,
      multiplier,
      payout,
      won: multiplier > 0 && multiplier < crashPoint,
    };
    this.history = [crashPoint, ...this.history].slice(0, 12);
    this.ticket = null;
    this.round = null;
    this.phase = 'landed';
    this.hands += 1;
    this.cancel();
    if (this.lastResult.won) {
      this.events.emit('ui:sound', multiplier >= 4 ? 'big-win' : 'win');
      this.events.emit('ui:toast', {
        message: `Retiré à ${multiplier.toFixed(2)} ×`,
        tone: 'good',
      });
    }
    return payout;
  }

  /** Stoppe l'animation sans toucher à l'argent (détruction de vue). */
  private cancel(): void {
    if (this.raf !== 0) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  destroy(): void {
    this.cancel();
    if (this.ticket !== null) {
      this.session.abandon(this.ticket, 'Table quittée en vol');
      this.ticket = null;
      this.round = null;
      this.phase = 'idle';
    }
  }
}
