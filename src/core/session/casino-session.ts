import { ECONOMY, STORAGE } from '../../config';
import { Bank } from '../bank/bank';
import type { Transaction } from '../bank/ledger';
import { chips, type Chips } from '../money/chips';
import { PlayerStats, type PlayerStatsSnapshot } from '../stats/player-stats';
import { levelFrom, type LevelInfo } from '../progress/level';
import { createCryptoRng, type RandomSource } from '../rng/random-source';
import { Persistence } from '../storage/persistence';
import type { SaveFile, SavePreferences } from '../storage/save-file';
import { createEmptySave } from '../storage/save-file';
import type { EventBus } from '../events/event-bus';
import type { CasinoEvents } from '../events/casino-events';
import { GameActionError, InsufficientChipsError } from '../utils/guards';

/** Reçu d'un tour en cours : la preuve comptable de la mise engagée. */
/**
 * Reçu d'un tour en cours.
 *
 * `stake` est volontairement muable : certaines tables enchaînent les relances dans un même tour
 * (double, séparation au blackjack). `closeRound` liqude la totalité avec un seul relevé de stats.
 */
export interface RoundTicket {
  readonly id: string;
  readonly gameId: string;
  stake: Chips;
  transaction: Transaction;
}

const MAX_PAYOUT_MULTIPLIER = 1_000;

export type BonusStatus =
  { readonly kind: 'ready' } | { readonly kind: 'waiting'; readonly nextAt: number };

/**
 * Orchestrateur de partie : le seul endroit qui fait vivre à la fois la cagnotte, les stats,
 * la progression et la sauvegarde.
 *
 * Cycle de vie d'un tour :
 *   `openRound()`  débite la mise (atome, avec refus si le solde est insuffisant)
 *   `closeRound()` crédite le payout, met à jour stats + niveau, planifie la sauvegarde
 *   `abandon()`    rembourne si le moteur lève en plein tour — le joueur ne perd jamais par bug
 */
export class CasinoSession {
  private bank: Bank;
  private readonly stats = new PlayerStats();
  private readonly persistence: Persistence;
  private readonly rng: RandomSource;
  private readonly startedAt = Date.now();

  private preferences: SavePreferences;
  private lastBonusAt: number | null;
  private refills = 0;
  private createdAt: string;
  private ticketCounter = 0;

  constructor(
    private readonly events: EventBus<CasinoEvents>,
    options: { readonly persistence?: Persistence; readonly rng?: RandomSource } = {},
  ) {
    this.persistence = options.persistence ?? new Persistence();
    this.rng = options.rng ?? createCryptoRng();

    const loaded = this.persistence.load();
    const save = loaded.save ?? createEmptySave(chips(ECONOMY.startingBalance));
    if (loaded.status === 'discarded') {
      this.events.emit('ui:toast', {
        message: 'Sauvegarde illisible, nouvelle partie démarrée.',
        tone: 'bad',
      });
    }

    this.bank = new Bank(chips(ECONOMY.startingBalance), save.wallet.transactions);
    this.stats.hydrate(save.stats);
    this.preferences = save.preferences;
    this.createdAt = save.meta.createdAt;
    this.lastBonusAt = save.meta.lastBonusAt === null ? null : Date.parse(save.meta.lastBonusAt);
    this.refills = save.meta.refills;

    this.events.emit('bank:balance', this.bank.balance);
  }

  /* ------------------------------------------------------------------ */
  /* Accès                                               */
  /* ------------------------------------------------------------------ */

  get balance(): Chips {
    return this.bank.balance;
  }

  get level(): LevelInfo {
    return levelFrom(this.stats.totalWagered);
  }

  get statistics(): PlayerStatsSnapshot {
    return this.stats.snapshot();
  }

  /** Nombre de renflouages accordés (pur indicatif : ils sont gratuits et illimités). */
  get refillCount(): number {
    return this.refills;
  }

  get prefs(): SavePreferences {
    return this.preferences;
  }

  /** Source d'aléatoire du session : les moteurs la reçoivent en paramètre, jamais l'inverse. */
  get randomness(): RandomSource {
    return this.rng;
  }

  get sessionSeconds(): number {
    return Math.round((Date.now() - this.startedAt) / 1000);
  }

  /* ------------------------------------------------------------------ */
  /* Tour de jeu                                           */
  /* ------------------------------------------------------------------ */

  openRound(gameId: string, stake: Chips, label: string): RoundTicket {
    if (!this.bank.affords(stake)) {
      throw new InsufficientChipsError(stake, this.bank.balance);
    }
    const transaction = this.bank.stake(stake, gameId, label);
    this.ticketCounter += 1;
    this.publishBalance(transaction);
    return { id: `round-${this.ticketCounter}`, gameId, stake, transaction };
  }

  closeRound(ticket: RoundTicket, payout: Chips, label: string): void {
    // Garde-fou : 1 000× la mise dépasse largement le plus gros multiplicateur de table (450× au
    // meilleur des cas sur Mirage Reels). Au-delà, c'est un bug de moteur, pas un jackpot.
    if (payout > ticket.stake * MAX_PAYOUT_MULTIPLIER) {
      throw new GameActionError(`Payout ${payout} refusé pour une mise de ${ticket.stake}.`);
    }
    const transaction = this.bank.credit(payout, ticket.gameId, label);
    this.publishBalance(transaction);

    const before = this.level.level;
    this.stats.recordRound({ gameId: ticket.gameId, stake: ticket.stake, payout });
    const after = this.level;

    if (after.level > before) {
      this.events.emit('progress:level', after);
      this.events.emit('ui:sound', 'level');
      this.events.emit('ui:toast', {
        message: `Niveau ${after.level} · ${after.title}`,
        tone: 'gold',
      });
    }
    this.persist();
  }

  /** Ajoute une relance au même tour (double / séparation). Le ticket porte la mise cumulée. */
  extend(ticket: RoundTicket, amount: Chips, label: string): void {
    if (!this.bank.affords(amount)) {
      throw new InsufficientChipsError(amount, this.bank.balance);
    }
    const transaction = this.bank.stake(amount, ticket.gameId, label);
    ticket.stake = chips(ticket.stake + amount);
    ticket.transaction = transaction;
    this.publishBalance(transaction);
  }

  /** Rembourse une mise engagée puis annulée (erreur moteur, table fermée). */
  abandon(ticket: RoundTicket, reason: string): void {
    const transaction = this.bank.grant(ticket.stake, 'refill', `Annulation · ${reason}`);
    this.publishBalance(transaction);
    this.persist();
  }

  /* ------------------------------------------------------------------ */
  /* Cagnotte                                            */
  /* ------------------------------------------------------------------ */

  dailyBonusStatus(now = Date.now()): BonusStatus {
    if (this.lastBonusAt === null) return { kind: 'ready' };
    const nextAt = this.lastBonusAt + ECONOMY.dailyBonusCooldownMs;
    return nextAt <= now ? { kind: 'ready' } : { kind: 'waiting', nextAt };
  }

  claimDailyBonus(): Chips {
    if (this.dailyBonusStatus().kind !== 'ready') {
      throw new GameActionError('Bonus quotidien pas encore disponible.');
    }
    const amount = chips(ECONOMY.dailyBonus);
    const transaction = this.bank.grant(amount, 'bonus', 'Bonus quotidien');
    this.lastBonusAt = Date.now();
    this.publishBalance(transaction);
    this.persist();
    return amount;
  }

  /** Remise à flot gratuite quand la cagnotte est vide. Aucun paiement, jamais. */
  canBailout(): boolean {
    return this.bank.balance < ECONOMY.minBet;
  }

  bailout(): Chips {
    const amount = chips(ECONOMY.bailoutAmount);
    const transaction = this.bank.grant(amount, 'refill', 'Renflouage');
    this.refills += 1;
    this.publishBalance(transaction);
    this.persist();
    return amount;
  }

  setPreference<K extends keyof SavePreferences>(key: K, value: SavePreferences[K]): void {
    this.preferences = { ...this.preferences, [key]: value };
    this.events.emit('prefs:change', this.preferences);
    this.persist();
  }

  /** Nouvelle partie : solde et stats repartent, les préférences survivent. */
  /** Écrit immédiatement (fermeture d'onglet, tests). */
  flushNow(): void {
    this.persistence.queue(this.toSaveFile());
    this.persistence.flush();
    this.events.emit('save:written', { at: new Date().toISOString() });
  }

  reset(): void {
    const fresh: SaveFile = {
      ...createEmptySave(chips(ECONOMY.startingBalance)),
      preferences: this.preferences,
    };
    this.persistence.wipe();
    this.applySave(fresh);
    this.persist();
    this.events.emit('ui:toast', { message: 'Nouvelle cagnotte distribuée.', tone: 'info' });
  }

  /* ------------------------------------------------------------------ */
  /* Interne                                             */
  /* ------------------------------------------------------------------ */

  private applySave(save: SaveFile): void {
    this.bank = new Bank(save.wallet.balance, save.wallet.transactions);
    this.stats.hydrate(save.stats);
    this.createdAt = save.meta.createdAt;
    this.lastBonusAt = save.meta.lastBonusAt === null ? null : Date.parse(save.meta.lastBonusAt);
    this.refills = save.meta.refills;
    this.events.emit('bank:balance', this.bank.balance);
  }

  toSaveFile(): SaveFile {
    const wallet = this.bank.snapshot();
    return {
      version: STORAGE.schemaVersion,
      savedAt: new Date().toISOString(),
      wallet: { balance: wallet.balance, transactions: wallet.transactions },
      stats: this.stats.snapshot(),
      meta: {
        createdAt: this.createdAt,
        lastSeenAt: new Date().toISOString(),
        lastBonusAt: this.lastBonusAt === null ? null : new Date(this.lastBonusAt).toISOString(),
        refills: this.refills,
      },
      preferences: this.preferences,
    };
  }

  private publishBalance(transaction: Transaction): void {
    this.events.emit('bank:transaction', transaction);
    this.events.emit('bank:balance', transaction.balanceAfter);
  }

  private persist(): void {
    if (!this.persistence.available) return;
    this.persistence.queue(this.toSaveFile());
  }
}
