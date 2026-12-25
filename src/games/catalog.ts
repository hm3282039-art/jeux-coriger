import type { CasinoSession } from '../core/session/casino-session';
import type { EventBus } from '../core/events/event-bus';
import type { CasinoEvents } from '../core/events/casino-events';
import type { GameDescriptor } from './game-contract';
import { SlotsController } from './slots/slots-controller';
import { BlackjackController } from './blackjack/blackjack-controller';
import { RouletteController } from './roulette/roulette-controller';
import { VideoPokerController } from './video-poker/video-poker-controller';
import { MinesController } from './mines/mines-controller';
import { CrashController } from './crash/crash-controller';
import { BettingController } from './betting/betting-controller';

/**
 * Catalogue des tables.
 *
 * Point d'entrée unique pour ajouter un jeu : créer le dossier dans `src/games/`, l'instancier
 * ici, puis gérer le nouveau `kind` dans l'aiguillage des vues (`src/ui/app.ts`). Le compilateur
 * refusera un kind sans vue grâce à la vérification d'exhaustivité du switch.
 */

interface BaseEntry {
  readonly descriptor: GameDescriptor;
}

export interface SlotsEntry extends BaseEntry {
  readonly kind: 'slots';
  readonly controller: SlotsController;
}

export interface BlackjackEntry extends BaseEntry {
  readonly kind: 'blackjack';
  readonly controller: BlackjackController;
}

export interface RouletteEntry extends BaseEntry {
  readonly kind: 'roulette';
  readonly controller: RouletteController;
}

export interface VideoPokerEntry extends BaseEntry {
  readonly kind: 'video-poker';
  readonly controller: VideoPokerController;
}

export interface MinesEntry extends BaseEntry {
  readonly kind: 'mines';
  readonly controller: MinesController;
}

export interface CrashEntry extends BaseEntry {
  readonly kind: 'crash';
  readonly controller: CrashController;
}

export interface BettingEntry extends BaseEntry {
  readonly kind: 'betting';
  readonly controller: BettingController;
}

export type GameEntry =
  | SlotsEntry
  | BlackjackEntry
  | RouletteEntry
  | VideoPokerEntry
  | MinesEntry
  | CrashEntry
  | BettingEntry;
export type GameKind = GameEntry['kind'];

export class GameCatalog {
  readonly entries: readonly GameEntry[];

  constructor(session: CasinoSession, events: EventBus<CasinoEvents>) {
    const slots = new SlotsController(session, events);
    const blackjack = new BlackjackController(session, events);
    const roulette = new RouletteController(session, events);
    const poker = new VideoPokerController(session, events);
    const mines = new MinesController(session, events);
    const crash = new CrashController(session, events);
    const betting = new BettingController(session, events);

    this.entries = [
      { kind: 'slots', descriptor: slots.descriptor, controller: slots },
      { kind: 'blackjack', descriptor: blackjack.descriptor, controller: blackjack },
      { kind: 'roulette', descriptor: roulette.descriptor, controller: roulette },
      { kind: 'video-poker', descriptor: poker.descriptor, controller: poker },
      { kind: 'mines', descriptor: mines.descriptor, controller: mines },
      { kind: 'crash', descriptor: crash.descriptor, controller: crash },
      { kind: 'betting', descriptor: betting.descriptor, controller: betting },
    ];
  }

  find<K extends GameKind>(kind: K): Extract<GameEntry, { kind: K }> | undefined {
    return this.entries.find((entry) => entry.kind === kind) as
      Extract<GameEntry, { kind: K }> | undefined;
  }

  /** Entrées regroupées par famille, pour le hall. */
  byFamily(): Map<GameEntry['descriptor']['family'], readonly GameEntry[]> {
    const groups = new Map<GameEntry['descriptor']['family'], GameEntry[]>();
    for (const entry of this.entries) {
      const bucket = groups.get(entry.descriptor.family) ?? [];
      bucket.push(entry);
      groups.set(entry.descriptor.family, bucket);
    }
    return groups;
  }

  /** Descriptifs, pour les cartons du lobby et les jauges génériques. */
  get descriptors(): readonly GameDescriptor[] {
    return this.entries.map((entry) => entry.descriptor);
  }
}
