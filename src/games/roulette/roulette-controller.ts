import { chips, type Chips } from '../../core/money/chips';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { CasinoSession, RoundTicket } from '../../core/session/casino-session';
import { GameActionError } from '../../core/utils/guards';
import { defaultStake, type BetLimits, type GameDescriptor } from '../game-contract';
import { BET_SPECS, ROULETTE, pocketColor, type BetKind, type PlacedBet } from './config';
import { betKey, settleBets, spinPocket, type SpinResult } from './engine';
import { computeRouletteRtp, oddsFor } from './odds';

/**
 * Contrôleur de la Roue Mirage.
 *
 * Il tient le tapis — la liste des mises posées — et la machine à états d'un tour. La boule et le
 * règlement viennent de fonctions pures, donc ce fichier ne contient aucune probabilité : seulement
 * des règles d'engagement de l'argent et de la diffusion d'événements.
 *
 * Flux d'argent : `spin` ouvre le ticket du tapis complet, fait tourner la boule, solde. Le tapis
 * est conservé après le tour — c'est l'usage à une table de roulette, on remet les mêmes cases.
 */

export interface RouletteHistoryEntry {
  readonly pocket: number;
  readonly color: 'red' | 'black' | 'zero';
}

export interface RouletteSnapshot {
  readonly slip: readonly PlacedBet[];
  readonly total: Chips;
  readonly last: SpinResult | null;
  readonly history: readonly RouletteHistoryEntry[];
  readonly spins: number;
}

export class RouletteController {
  private slip: PlacedBet[] = [];
  private last: SpinResult | null = null;
  private history: RouletteHistoryEntry[] = [];
  private spins = 0;
  private ticket: RoundTicket | null = null;

  constructor(
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
  ) {}

  readonly descriptor: GameDescriptor = {
    id: ROULETTE.id,
    name: ROULETTE.name,
    tagline: ROULETTE.tagline,
    limits: { min: ROULETTE.minBet, max: ROULETTE.maxBet, steps: ROULETTE.betSteps },
    theoreticalRtp: computeRouletteRtp(),
    rtpBasis: 'exact',
    rtpNote:
      'Le zéro est la seule case qui rapporte à la maison : chaque mise de cette table a exactement ' +
      'le même retour, du plein à 35:1 comme de la chance simple à 1:1.',
    glyph: '◎',
    family: 'tables',
    howToPlay: [
      'Pose des jetons sur le tapis : une case, une couleur, une douzaine, autant de mises que tu veux.',
      'La boule tourne sur 37 cases. Le zéro emporte toutes les mises, sauf si tu l’avais visé.',
      'Un plein paie 35:1, une douzaine 2:1, une chance simple 1:1 — et chacune offre la même espérance de gain.',
      'La boule n’a pas de mémoire : dix rouges d’affilée ne rendent le noir ni plus ni moins probable.',
    ],
  };

  get limits(): BetLimits {
    return this.descriptor.limits;
  }

  get snapshot(): RouletteSnapshot {
    return {
      slip: [...this.slip],
      total: this.total,
      last: this.last,
      history: [...this.history],
      spins: this.spins,
    };
  }

  get total(): Chips {
    return chips(this.slip.reduce((sum, bet) => sum + Number(bet.amount), 0));
  }

  /** Somme déjà posée sur une case, pour dessiner la pile de jetons. */
  amountOn(key: string): number {
    return this.slip.find((bet) => bet.key === key)?.amount ?? 0;
  }

  /**
   * Pose des jetons. Une seule pile par case visée : retaper la même case grossit la pile au lieu
   * d'ajouter une ligne, ce qui garde le tapis lisible et le plafond de table vérifiable.
   */
  place(kind: BetKind, value: number | null, amount: Chips): boolean {
    if (this.ticket !== null) return false;

    const key = betKey(kind, value);
    const spec = BET_SPECS[kind];
    const existing = this.slip.find((bet) => bet.key === key);
    const next = Number(existing?.amount ?? 0) + Number(amount);

    if (next > Number(this.limits.max)) return false;
    if (chips(next) > this.session.balance) return false;

    const label =
      kind === 'straight'
        ? `Plein ${value ?? 0}`
        : value === null
          ? spec.label
          : `${spec.label} ${value}`;
    const bet: PlacedBet = { key, kind, value, amount: chips(next), label };

    this.slip = existing
      ? this.slip.map((entry) => (entry.key === key ? bet : entry))
      : [...this.slip, bet];
    this.events.emit('ui:sound', 'chip');
    return true;
  }

  remove(key: string): void {
    if (this.ticket !== null) return;
    this.slip = this.slip.filter((bet) => bet.key !== key);
  }

  clearSlip(): void {
    if (this.ticket !== null) return;
    this.slip = [];
  }

  /** Mise conseillée quand le tapis est vide : le plus petit palier que le solde autorise. */
  suggestedBet(): Chips {
    return this.slip.length > 0 ? this.total : defaultStake(this.limits, this.session.balance);
  }

  /** Un tour complet : boule, règlement, journal. La vue n'a plus qu'à animer. */
  spin(): SpinResult {
    if (this.ticket !== null) throw new GameActionError('La boule tourne déjà.');
    if (this.slip.length === 0) throw new GameActionError('Aucune mise sur le tapis.');

    const stake = this.total;
    if (stake < this.limits.min) throw new GameActionError('Tapis inférieur à la mise minimale.');

    this.ticket = this.session.openRound(ROULETTE.id, stake, `Tapis · ${ROULETTE.name}`);
    const result = settleBets(this.slip, spinPocket(this.session.randomness));
    this.session.closeRound(this.ticket, result.totals.paid, `Case ${result.pocket}`);
    this.ticket = null;

    this.last = result;
    this.history = [
      { pocket: result.pocket, color: pocketColor(result.pocket) },
      ...this.history,
    ].slice(0, 18);
    this.spins += 1;

    this.events.emit('ui:sound', 'spin');
    if (result.totals.paid > 0) {
      const big = result.totals.paid >= stake * 10;
      this.events.emit('ui:sound', big ? 'big-win' : 'win');
      const net = Number(result.totals.paid) - Number(stake);
      this.events.emit('ui:toast', {
        message: `Case ${result.pocket} · ${big ? 'gros gain' : 'gain'} +${net}`,
        tone: big ? 'gold' : 'good',
      });
    } else {
      this.events.emit('ui:sound', 'lose');
    }

    return result;
  }

  oddsFor(kind: BetKind) {
    return oddsFor(kind);
  }

  /** Table fermée en cours de tour : on rembourse le tapis, on ne le laisse pas en suspens. */
  destroy(): void {
    if (this.ticket !== null) {
      this.session.abandon(this.ticket, 'Table de roulette quittée');
      this.ticket = null;
    }
  }
}
