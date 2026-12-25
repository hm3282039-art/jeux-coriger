import type { CasinoSession } from '../core/session/casino-session';
import type { EventBus } from '../core/events/event-bus';
import type { CasinoEvents } from '../core/events/casino-events';
import type { GameDescriptor } from './game-contract';
import { SlotsController } from './slots/slots-controller';
import { BlackjackController } from './blackjack/blackjack-controller';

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

export type GameEntry = SlotsEntry | BlackjackEntry;
export type GameKind = GameEntry['kind'];

export class GameCatalog {
  readonly entries: readonly GameEntry[];

  constructor(session: CasinoSession, events: EventBus<CasinoEvents>) {
    const slots = new SlotsController(session, events);
    const blackjack = new BlackjackController(session, events);
    this.entries = [
      { kind: 'slots', descriptor: slots.descriptor, controller: slots },
      { kind: 'blackjack', descriptor: blackjack.descriptor, controller: blackjack },
    ];
  }

  find(kind: GameKind): GameEntry | undefined {
    return this.entries.find((entry) => entry.kind === kind);
  }

  /** Descriptifs, pour les cartons du lobby et les jauges génériques. */
  get descriptors(): readonly GameDescriptor[] {
    return this.entries.map((entry) => entry.descriptor);
  }
}
