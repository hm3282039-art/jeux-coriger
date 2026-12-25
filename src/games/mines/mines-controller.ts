import { chips, type Chips } from '../../core/money/chips';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { CasinoSession, RoundTicket } from '../../core/session/casino-session';
import { GameActionError } from '../../core/utils/guards';
import { defaultStake, snapStake, type BetLimits, type GameDescriptor } from '../game-contract';
import { MINES, cashoutValue, exactRtp, labelFor, multiplierFor } from './config';
import { buildBoard, emptyBoard, isBusted, reveal, safeCount, type MinesBoard } from './engine';

/**
 * Contrôleur du Champ de Mines.
 *
 * Le ticket vit du clic sur « Démarrer » jusqu'à l'encaissement ou l'explosion. Chaque palier
 * est vérifié contre `multiplierFor`, donc la vue ne peut pas demander un gain que le plateau
 * n'autorise pas — et le joueur ne peut pas non plus encaisser deux fois.
 */

export interface MinesSnapshot {
  readonly board: MinesBoard;
  readonly stake: Chips;
  readonly mines: number;
  readonly picks: number;
  readonly running: boolean;
  readonly multiplier: number;
  readonly nextMultiplier: number;
  readonly cashout: Chips;
  readonly lastCashout: Chips;
  readonly hands: number;
}

export class MinesController {
  private board: MinesBoard = emptyBoard();
  private stake: Chips;
  private mineCount = 3;
  private ticket: RoundTicket | null = null;
  private hands = 0;
  private lastCashout: Chips = chips(0);

  constructor(
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
  ) {
    this.stake = defaultStake(this.limits, session.balance);
  }

  readonly descriptor: GameDescriptor = {
    id: MINES.id,
    name: MINES.name,
    tagline: MINES.tagline,
    limits: { min: MINES.minBet, max: MINES.maxBet, steps: MINES.betSteps },
    theoreticalRtp: 99,
    rtpBasis: 'constructed',
    rtpNote:
      'Le multiplicateur de chaque palier est calculé depuis la probabilité exacte de survivre, ' +
      'minus 1 %. Le retour est donc le même avec une bombe ou avec quinze — et aucune séquence de ' +
      'clics ne peut l’améliorer.',
    glyph: '✱',
    family: 'mini',
    howToPlay: [
      'Choisis ton nombre de bombes, mise, puis retourne les cases une par une.',
      'Chaque case sûre fait monter le multiplicateur. Tu encaisses quand tu veux : le tour s’arrête là.',
      'Une bombe touchée solde la mise. Le plateau est tiré avant ton premier clic, il ne change pas.',
      'Peu importe ton réglage, le retour calculé reste à 99 % : c’est la démonstration qu’aucune tactique ne bat les probabilités.',
    ],
  };

  get limits(): BetLimits {
    return this.descriptor.limits;
  }

  get snapshot(): MinesSnapshot {
    const picks = this.board.revealed.length;
    return {
      board: this.board,
      stake: this.stake,
      mines: this.mineCount,
      picks,
      running: this.ticket !== null,
      multiplier: multiplierFor(this.mineCount, picks),
      nextMultiplier: multiplierFor(this.mineCount, picks + 1),
      cashout: cashoutValue(this.liveStake, this.mineCount, picks),
      lastCashout: this.lastCashout,
      hands: this.hands,
    };
  }

  private get liveStake(): Chips {
    return this.ticket?.stake ?? this.stake;
  }

  get nextStake(): Chips {
    return this.stake;
  }

  setStake(amount: Chips): Chips {
    if (this.ticket !== null) return this.stake;
    this.stake = snapStake(this.limits, amount, this.session.balance);
    this.events.emit('ui:sound', 'chip');
    return this.stake;
  }

  setMines(count: number): void {
    if (this.ticket !== null) return;
    if (!MINES.mineOptions.includes(count as (typeof MINES.mineOptions)[number])) {
      throw new GameActionError(`Nombre de bombes refusé : ${count}.`);
    }
    this.mineCount = count;
  }

  /** Palier suivant, ou `null` si le plateau est complet. */
  get safeTilesLeft(): number {
    return this.board.mines.length === 0 ? 0 : safeCount(this.board) - this.board.revealed.length;
  }

  start(): void {
    if (this.ticket !== null) throw new GameActionError('Un tour est déjà en cours.');
    const stake = chips(Math.min(Number(this.stake), Number(this.session.balance)));
    if (stake < this.limits.min)
      throw new GameActionError('Solde insuffisant pour la mise minimale.');

    this.ticket = this.session.openRound(MINES.id, stake, `Grille ${this.mineCount} bombes`);
    this.board = buildBoard(this.session.randomness, this.mineCount);
    this.events.emit('ui:sound', 'deal');
  }

  click(tile: number): 'safe' | 'boom' {
    if (this.ticket === null) throw new GameActionError('Lance une grille avant de cliquer.');
    const before = this.board;
    this.board = reveal(before, tile);

    if (isBusted(this.board)) {
      this.settle(chips(0), `Bombe · case ${tile + 1}`);
      this.events.emit('ui:sound', 'lose');
      this.events.emit('ui:toast', { message: 'Bombe. Mise perdue.', tone: 'bad' });
      return 'boom';
    }

    this.events.emit('ui:sound', 'reel-stop');
    return 'safe';
  }

  cashout(): Chips {
    if (this.ticket === null) throw new GameActionError('Aucun tour en cours.');
    if (this.board.revealed.length === 0) throw new GameActionError('Retourne au moins une case.');
    const payout = cashoutValue(this.liveStake, this.mineCount, this.board.revealed.length);
    this.settle(payout, `Retrait · ${labelFor(this.board.revealed.length)}`);
    this.events.emit('ui:sound', 'win');
    return payout;
  }

  /** Abandon propre : on peut aussi choisir de laisser courir la mise (rare, mais légal). */
  fold(): void {
    if (this.ticket === null) return;
    this.settle(chips(0), 'Abandon');
    this.events.emit('ui:sound', 'lose');
  }

  /** Retour calculé du palier courant, affiché sous la grille. */
  get currentRtp(): number {
    return exactRtp(this.mineCount, Math.max(1, this.board.revealed.length));
  }

  destroy(): void {
    if (this.ticket !== null) {
      // La grille n'est pas réglée d'office : on rembourse ce qui n'a pas encore été joué.
      const payout =
        this.board.revealed.length > 0
          ? cashoutValue(this.liveStake, this.mineCount, this.board.revealed.length)
          : chips(0);
      this.settle(payout, 'Table quittée');
    }
  }

  private settle(payout: Chips, label: string): void {
    if (this.ticket === null) return;
    this.session.closeRound(this.ticket, payout, label);
    this.lastCashout = chips(Math.max(0, Number(payout) - Number(this.ticket.stake)));
    this.ticket = null;
    this.hands += 1;
    this.board = emptyBoard();
  }
}
