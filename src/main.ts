import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/shell.css';
import './ui/styles/slots.css';
import './ui/styles/blackjack.css';
import './ui/styles/roulette.css';
import './ui/styles/poker.css';
import './ui/styles/mini.css';
import './ui/styles/betting.css';

import { App } from './ui/app';
import type { CasinoSession } from './core/session/casino-session';
import type { GameCatalog } from './games/catalog';
import type { EventBus } from './core/events/event-bus';
import type { CasinoEvents } from './core/events/casino-events';

declare global {
  interface Window {
    LuckyMirage?: {
      readonly session: CasinoSession;
      readonly catalog: GameCatalog;
      readonly events: EventBus<CasinoEvents>;
      readonly app: App;
    };
  }
}

/**
 * Point d'entrée : monter la coquille et l'exposer en lecture seule dans la console.
 *
 * `window.LuckyMirage` sert au débogage (inspecter le solde, rejouer une donne). Il n'y a aucune
 * API publique : on ne peut pas créditer la cagnotte depuis la console, parce que le solde se
 * recalcule toujours depuis le journal des transactions.
 */

const root = document.getElementById('app');
if (root === null) throw new Error('Élément #app absent de la page.');

const app = new App(root);
app.start();

const tools = app.devtools;
window.LuckyMirage = {
  session: tools.session,
  catalog: tools.catalog,
  events: tools.events,
  app,
};
