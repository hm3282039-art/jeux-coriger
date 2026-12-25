// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chips } from '../src/core/money/chips';
import { createSeededRng } from '../src/core/rng/random-source';
import { EventBus } from '../src/core/events/event-bus';
import type { CasinoEvents } from '../src/core/events/casino-events';
import { Persistence, createMemoryStore } from '../src/core/storage/persistence';
import { CasinoSession } from '../src/core/session/casino-session';
import { GameCatalog } from '../src/games/catalog';
import { SlotsView } from '../src/ui/views/slots-view';
import { BlackjackView } from '../src/ui/views/blackjack-view';
import { LobbyView } from '../src/ui/views/lobby-view';

/**
 * Tests d'interface.
 *
 * Ils ne vérifient pas le rendu pixel : ils garantissent qu'une vue se monte, qu'un clic produit
 * un mouvement de cagnotte et qu'aucun accès DOM n'explose. C'est la couche où les erreurs de
 * typage compilent très bien mais cassent à l'exécution.
 */

interface Harness {
  session: CasinoSession;
  events: EventBus<CasinoEvents>;
  catalog: GameCatalog;
}

function harness(seed = 4242): Harness {
  const events = new EventBus<CasinoEvents>();
  const session = new CasinoSession(events, {
    persistence: new Persistence({ store: createMemoryStore(), key: 'test/ui', debounceMs: 0 }),
    rng: createSeededRng(seed),
  });
  return { session, events, catalog: new GameCatalog(session, events) };
}

function click(node: Element | null | undefined): void {
  if (!(node instanceof HTMLElement)) throw new Error('Élément introuvable pour le clic.');
  node.click();
}

beforeEach(() => {
  document.body.replaceChildren();
  window.location.hash = '';
});

describe('vue Mirage Reels', () => {
  it('se monte avec trois rouleaux et un rack de jetons', () => {
    const { session, events, catalog } = harness();
    const entry = catalog.find('slots');
    if (entry?.kind !== 'slots') throw new Error('catalogue incomplet');

    const view = new SlotsView(entry.controller, session, events);
    expect(view.node.querySelectorAll('.reel')).toHaveLength(3);
    expect(view.node.querySelectorAll('.chip').length).toBeGreaterThan(0);
    expect(view.node.querySelector('.paytable')).not.toBeNull();
  });

  it('un tour débite la mise, anime puis rend le gain', () => {
    vi.useFakeTimers();
    const { session, events, catalog } = harness(999);
    const entry = catalog.find('slots');
    if (entry?.kind !== 'slots') throw new Error('catalogue incomplet');

    const view = new SlotsView(entry.controller, session, events);
    document.body.appendChild(view.node);

    const before = Number(session.balance);
    const stake = Number(entry.controller.nextStake);
    click(view.node.querySelector('.btn--spin'));

    // Le tour est réglé en une fois, avant l'animation : on vérifie l'invariant comptable complet.
    const last = entry.controller.snapshot.last;
    if (last === null) throw new Error('Le tour n’a pas été journalisé.');
    expect(Number(session.balance)).toBe(before - stake + Number(last.payout));

    vi.advanceTimersByTime(2_000);
    const banner = view.node.querySelector('.banner__title');
    expect(banner?.textContent).toBeTruthy();
    expect(view.node.querySelector('.reels__live, .sr-only')?.textContent).toContain('Arrêt');

    view.destroy();
    vi.useRealTimers();
  });

  it('met le bouton hors service si la cagnotte ne couvre pas la mise minimale', () => {
    const { session, events, catalog } = harness(5);
    const entry = catalog.find('slots');
    if (entry?.kind !== 'slots') throw new Error('catalogue incomplet');

    const view = new SlotsView(entry.controller, session, events);
    const ticket = session.openRound('slots', chips(1_000), 'Vider la cagnotte');
    session.closeRound(ticket, chips(0), 'Perdu');
    expect(session.balance).toBe(0);

    view.refreshFromOutside?.();
    const spin = view.node.querySelector<HTMLButtonElement>('.btn--spin');
    expect(spin?.disabled).toBe(true);
    expect(view.node.querySelector('.reel')).not.toBeNull();
  });
});

describe('vue Table Noire', () => {
  it('distribue deux cartes à chacun et allume les actions', () => {
    const { session, events, catalog } = harness(31);
    const entry = catalog.find('blackjack');
    if (entry?.kind !== 'blackjack') throw new Error('catalogue incomplet');

    const view = new BlackjackView(entry.controller, session, events);
    document.body.appendChild(view.node);

    click(view.node.querySelector('.btn--deal'));

    expect(view.node.querySelectorAll('.cards--dealer .card')).toHaveLength(2);
    expect(view.node.querySelector('.cards--dealer .card--hidden')).not.toBeNull();
    expect(view.node.querySelectorAll('.hand')).toHaveLength(1);
    expect(view.node.querySelector('.coach__move')?.textContent).toBeTruthy();
  });

  it('solde la main sur « Rester » et rend l’argent', () => {
    vi.useFakeTimers();
    const { session, events, catalog } = harness(77);
    const entry = catalog.find('blackjack');
    if (entry?.kind !== 'blackjack') throw new Error('catalogue incomplet');

    const view = new BlackjackView(entry.controller, session, events);
    document.body.appendChild(view.node);

    const start = Number(session.balance);
    click(view.node.querySelector('.btn--deal'));
    const stake = Number(entry.controller.view.hands[0]?.stake ?? 0);
    expect(Number(session.balance)).toBe(start - stake);

    // Il est peut-être déjà fermé (21 naturel ou blackjack du croupier) : on ne force pas.
    const stand = view.node.querySelector<HTMLButtonElement>('.btn--stand');
    if (stand !== null && !stand.disabled) click(stand);

    vi.advanceTimersByTime(1_000);
    expect(entry.controller.view.phase).toBe('payout');
    expect(entry.controller.inRound).toBe(false);
    expect(Number(session.balance)).toBeGreaterThanOrEqual(start - stake);

    view.destroy();
    vi.useRealTimers();
  });

  it('refuse un coup illégal sans casser l’écran', () => {
    const { session, events, catalog } = harness(8);
    const entry = catalog.find('blackjack');
    if (entry?.kind !== 'blackjack') throw new Error('catalogue incomplet');

    const view = new BlackjackView(entry.controller, session, events);
    document.body.appendChild(view.node);

    // Avant la donne, les coups sont rendus impossibles à deux niveaux : bouton désactivé
    // (le clic ne part pas) et raccourci clavier refusé par la vue.
    const hit = view.node.querySelector<HTMLButtonElement>('.btn--hit');
    expect(hit?.disabled).toBe(true);
    click(hit);
    expect(view.node.querySelector('.banner__title')?.textContent).not.toContain('Coup refusé');
    expect(view.handleKey('h')).toBe(false);
    expect(entry.controller.inRound).toBe(false);
  });
});

describe('vue Hall', () => {
  it('liste les tables du catalogue et navigue au clic', () => {
    const { session, events, catalog } = harness(12);
    const seen: string[] = [];
    const view = new LobbyView(catalog, session, events, (kind) => seen.push(kind));
    document.body.appendChild(view.node);

    expect(view.node.querySelectorAll('.card-game')).toHaveLength(catalog.entries.length);

    // Le hall est groupé par famille : « tables » d'abord, donc la première carte est le blackjack.
    const families = [...view.node.querySelectorAll('.family .section__title')].map(
      (node) => node.textContent,
    );
    expect(families).toEqual(['Les grandes tables', 'Mini-jeux', 'Paris sportifs fictifs']);
    expect(view.node.querySelectorAll('.card-game__how')).toHaveLength(catalog.entries.length);

    click(view.node.querySelector('.card-game__cta'));
    expect(seen).toEqual(['blackjack']);

    // Un clic sur n'importe quelle carte mène bien à sa table.
    const cards = [...view.node.querySelectorAll<HTMLElement>('.card-game')];
    click(cards[6]?.querySelector('.card-game__cta'));
    expect(seen).toEqual(['blackjack', 'betting']);
    expect(
      cards.map((card) => card.querySelector('.card-game__cta')?.getAttribute('aria-label')),
    ).toContain('S’asseoir · Le Comptoir Poker');

    view.destroy();
  });

  it('accorde le bonus quotidien une fois', () => {
    const { session, events, catalog } = harness(13);
    const before = Number(session.balance);
    const view = new LobbyView(catalog, session, events, () => undefined);
    document.body.appendChild(view.node);

    click(view.node.querySelector('.vault__actions .btn'));
    expect(Number(session.balance)).toBe(before + 250);
    expect(view.node.querySelector<HTMLButtonElement>('.vault__actions .btn')?.disabled).toBe(true);

    view.destroy();
  });
});
