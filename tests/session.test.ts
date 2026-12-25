import { describe, expect, it } from 'vitest';
import { chips } from '../src/core/money/chips';
import { createSeededRng } from '../src/core/rng/random-source';
import { EventBus } from '../src/core/events/event-bus';
import { Persistence, createMemoryStore } from '../src/core/storage/persistence';
import { CasinoSession } from '../src/core/session/casino-session';
import type { CasinoEvents } from '../src/core/events/casino-events';
import { GameActionError, InsufficientChipsError } from '../src/core/utils/guards';
import { ECONOMY } from '../src/config';

/**
 * Tests d'intégration du noyau : cagnotte + stats + niveau + sauvegarde, sans DOM.
 *
 * Ils verrouillent l'invariant central du projet : la somme des écritures du journal est toujours
 * égale au solde affiché, et un tour ne peut jamais créer ou faire disparaître des jetons.
 */

function makeSession(seed = 1): {
  session: CasinoSession;
  events: EventBus<CasinoEvents>;
  store: ReturnType<typeof createMemoryStore>;
} {
  const events = new EventBus<CasinoEvents>();
  const store = createMemoryStore();
  const session = new CasinoSession(events, {
    persistence: new Persistence({ store, key: 'test/session', debounceMs: 0 }),
    rng: createSeededRng(seed),
  });
  return { session, events, store };
}

describe('CasinoSession · argent', () => {
  it('ouvre une partie avec la dotation de config', () => {
    const { session } = makeSession();
    expect(session.balance).toBe(ECONOMY.startingBalance);
    expect(session.statistics.rounds).toBe(0);
  });

  it('débite la mise à l’ouverture, crédite le payout à la clôture', () => {
    const { session } = makeSession();
    const ticket = session.openRound('slots', chips(200), 'Mise');
    expect(session.balance).toBe(800);
    session.closeRound(ticket, chips(600), 'Gain');
    expect(session.balance).toBe(1_400);
  });

  it('comptabilise un tour avec ses relances dans un seul relevé', () => {
    const { session } = makeSession();
    const ticket = session.openRound('blackjack', chips(100), 'Mise');
    session.extend(ticket, chips(100), 'Double');
    expect(ticket.stake).toBe(200);
    expect(session.balance).toBe(800);

    session.closeRound(ticket, chips(400), 'Main gagnée');
    const stats = session.statistics;
    expect(stats.rounds).toBe(1);
    expect(stats.wagered).toBe(200);
    expect(stats.paid).toBe(400);
    expect(stats.wins).toBe(1);
    expect(stats.biggestWin).toBe(200);
  });

  it('refuse une mise que le solde ne couvre pas', () => {
    const { session } = makeSession();
    expect(() => session.openRound('slots', chips(5_000), 'Mise')).toThrow(InsufficientChipsError);
    expect(session.balance).toBe(1_000);
  });

  it('refunde un tour abandonné', () => {
    const { session } = makeSession();
    const ticket = session.openRound('slots', chips(300), 'Mise');
    session.abandon(ticket, 'erreur moteur');
    expect(session.balance).toBe(1_000);
    expect(session.statistics.rounds).toBe(0);
  });

  it('refuse un payout fantaisiste (garde-fou de table)', () => {
    const { session } = makeSession();
    const ticket = session.openRound('slots', chips(10), 'Mise');
    expect(() => session.closeRound(ticket, chips(50_000), 'Triche')).toThrow(GameActionError);
  });

  it('publie chaque mouvement sur le bus', () => {
    const { session, events } = makeSession();
    const seen: string[] = [];
    events.on('bank:transaction', (tx) => seen.push(tx.kind));
    events.on('bank:balance', () => seen.push('balance'));

    const ticket = session.openRound('slots', chips(10), 'Mise');
    session.closeRound(ticket, chips(0), 'Sans gain');
    expect(seen).toEqual(['bet', 'balance', 'payout', 'balance']);
  });
});

describe('CasinoSession · progression', () => {
  it('monte de niveau au seuil défini par la config', () => {
    const { session, events } = makeSession();
    expect(session.level.level).toBe(1);

    const notices: string[] = [];
    events.on('progress:level', (info) => notices.push(`n${info.level}`));

    // Il faut ECONOMY.startingBalance = 1000 et PROGRESSION.chipsPerLevel = 1000.
    for (let i = 0; i < 10; i += 1) {
      const ticket = session.openRound('slots', chips(100), 'Mise');
      session.closeRound(ticket, chips(0), 'Sans gain');
    }
    expect(session.level.level).toBe(2);
    expect(notices).toEqual(['n2']);
  });

  it('compte les jetons misés dans le niveau courant', () => {
    const { session } = makeSession();
    const ticket = session.openRound('slots', chips(10), 'Mise');
    session.closeRound(ticket, chips(0), 'Sans gain');
    expect(session.level.intoLevel).toBe(10);
  });
});

describe('CasinoSession · cagnotte de secours', () => {
  it('propose un renflouage gratuit quand plus rien n’est jouable', () => {
    const { session } = makeSession();
    let guard = 0;
    while (Number(session.balance) >= ECONOMY.minBet && guard < 100) {
      const ticket = session.openRound(
        'slots',
        chips(Math.min(250, Number(session.balance))),
        'Mise',
      );
      session.closeRound(ticket, chips(0), 'Sans gain');
      guard += 1;
    }
    expect(session.canBailout()).toBe(true);
    const granted = session.bailout();
    expect(granted).toBe(ECONOMY.bailoutAmount);
    expect(session.balance).toBe(granted);
  });

  it('accorde le bonus quotidien une seule fois par fenêtre', () => {
    const { session } = makeSession();
    expect(session.dailyBonusStatus().kind).toBe('ready');
    const granted = session.claimDailyBonus();
    expect(granted).toBe(ECONOMY.dailyBonus);
    expect(session.dailyBonusStatus().kind).toBe('waiting');
    expect(() => session.claimDailyBonus()).toThrow(GameActionError);
  });

  it('ne peut pas être soldée en négatif', () => {
    const { session } = makeSession();
    expect(() => session.openRound('slots', chips(999_999), 'Mise')).toThrow();
    expect(session.balance).toBeGreaterThanOrEqual(0);
  });
});

describe('CasinoSession · sauvegarde', () => {
  it('rejoue l’historique après rechargement', () => {
    const events = new EventBus<CasinoEvents>();
    const store = createMemoryStore();
    const persistence = () => new Persistence({ store, key: 'test/reload', debounceMs: 0 });

    const first = new CasinoSession(events, {
      persistence: persistence(),
      rng: createSeededRng(3),
    });
    const ticket = first.openRound('slots', chips(250), 'Mise');
    first.closeRound(ticket, chips(1_000), 'Gain');
    const expected = first.balance;
    first.flushNow();

    const second = new CasinoSession(events, {
      persistence: persistence(),
      rng: createSeededRng(4),
    });
    expect(second.balance).toBe(expected);
    expect(second.statistics.rounds).toBe(1);
    expect(second.statistics.wagered).toBe(250);
    expect(second.level.level).toBe(1);
  });

  it('repart proprement sur une sauvegarde altérée et le signale', () => {
    const events = new EventBus<CasinoEvents>();
    const store = createMemoryStore();
    const key = 'test/corrupt';
    store.setItem(key, '{{{ pas du json');

    const toasts: string[] = [];
    events.on('ui:toast', (toast) => toasts.push(toast.message));

    const session = new CasinoSession(events, {
      persistence: new Persistence({ store, key, debounceMs: 0 }),
      rng: createSeededRng(5),
    });
    expect(session.balance).toBe(ECONOMY.startingBalance);
    expect(toasts.join(' ')).toContain('nouvelle partie');
  });

  it('repart de zéro sur reset, en gardant les préférences', () => {
    const { session } = makeSession();
    session.setPreference('sound', false);
    const ticket = session.openRound('slots', chips(500), 'Mise');
    session.closeRound(ticket, chips(0), 'Sans gain');
    expect(session.balance).toBe(500);

    session.reset();
    expect(session.balance).toBe(ECONOMY.startingBalance);
    expect(session.statistics.rounds).toBe(0);
    expect(session.prefs.sound).toBe(false);
  });

  it('persiste les préférences', () => {
    const events = new EventBus<CasinoEvents>();
    const store = createMemoryStore();
    const session = new CasinoSession(events, {
      persistence: new Persistence({ store, key: 'test/prefs', debounceMs: 0 }),
      rng: createSeededRng(6),
    });
    session.setPreference('reducedMotion', true);
    session.flushNow();

    const reloaded = new CasinoSession(events, {
      persistence: new Persistence({ store, key: 'test/prefs', debounceMs: 0 }),
      rng: createSeededRng(7),
    });
    expect(reloaded.prefs.reducedMotion).toBe(true);
  });
});
