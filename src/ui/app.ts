import { BRAND, ECONOMY } from '../config';
import { EventBus } from '../core/events/event-bus';
import type { CasinoEvents } from '../core/events/casino-events';
import { CasinoSession } from '../core/session/casino-session';
import { formatChips } from '../core/money/chips';
import { GameCatalog } from '../games/catalog';
import { append, box, button, clear, div, el, on, text, wrap } from './dom';
import { BalanceHud } from './components/balance-hud';
import { Modal } from './components/modal';
import { ToastStack } from './components/toast-stack';
import { SoundEngine } from './audio/sound-engine';
import { LobbyView } from './views/lobby-view';
import { SlotsView } from './views/slots-view';
import { BlackjackView } from './views/blackjack-view';
import { RouletteView } from './views/roulette-view';
import { VideoPokerView } from './views/video-poker-view';
import { MinesView } from './views/mines-view';
import { CrashView } from './views/crash-view';
import { BettingView } from './views/betting-view';
import { currentScreen, goTo, onScreenChange, SCREEN_LABELS, type Screen } from './router';
import type { View } from './views/view';

/**
 * Coquille de l'application : en-tête, scène, notifications, réglages.
 *
 * L'aiguillage `kind -> vue` est un `switch` exhaustif : ajouter un jeu au catalogue sans créer sa
 * vue est une erreur de compilation, pas une page blanche au hasard.
 */
export class App {
  private readonly events = new EventBus<CasinoEvents>();
  private readonly session: CasinoSession;
  private readonly catalog: GameCatalog;
  private readonly sound: SoundEngine;

  private readonly stage: HTMLElement;
  private readonly nav: HTMLElement;
  private readonly hud: BalanceHud;
  private readonly toasts: ToastStack;
  private readonly settings: Modal;
  private readonly bailout: Modal;

  private readonly views = new Map<Screen, View>();
  private screen: Screen = 'lobby';
  private bailoutShown = false;
  private readonly cleanups: (() => void)[] = [];

  constructor(private readonly root: HTMLElement) {
    this.session = new CasinoSession(this.events);
    this.catalog = new GameCatalog(this.session, this.events);
    this.sound = new SoundEngine(this.events);
    this.sound.setEnabled(this.session.prefs.sound);

    /* --- en-tête --- */
    const header = el('header', 'topbar');
    const brand = box('brand');
    const brandName = el('span', 'brand__name');
    brandName.textContent = BRAND.name;
    const brandSub = el('span', 'brand__sub');
    brandSub.textContent = 'casino fictif · jetons sans valeur';
    append(brand, brandName, brandSub);

    this.nav = el('nav', 'nav');
    this.nav.setAttribute('aria-label', 'Tables');

    this.hud = new BalanceHud(this.session, this.events);

    const gear = button('Réglages', 'btn btn--ghost topbar__gear');
    on(gear, 'click', () => this.settings.open());

    append(header, brand, this.nav, this.hud.node, gear);

    /* --- scène + pied --- */
    this.stage = div('stage');
    const main = el('main', 'main');
    main.id = 'scene';
    main.appendChild(this.stage);

    this.toasts = new ToastStack(this.events);

    const footer = el('footer', 'foot');
    const footText = text(
      'Aucun argent réel · aucune acquisition · aucun compte. Les jetons sont offerts et sans valeur.',
      'foot__line',
    );
    const keys = box('foot__keys');
    for (const [key, label] of [
      ['1', 'hall'],
      ['2', 'machine'],
      ['3', 'blackjack'],
      ['espace', 'jouer'],
      ['H / S', 'tirer / rester'],
    ] as const) {
      keys.appendChild(box('kbd', wrap('kbd', undefined, text(key)), text(label, 'kbd__label')));
    }
    append(footer, footText, keys);

    append(this.root, header, main, footer, this.toasts.node);

    /* --- modales --- */
    this.settings = new Modal('Réglages');
    this.settings.setTitle('Réglages');
    this.settings.setBody(this.buildSettings());

    this.bailout = new Modal('Cagnotte vide');
    this.bailout.setTitle('Plus un jeton');
    this.bailout.setBody(this.buildBailout());

    append(document.body, this.settings.node, this.bailout.node);

    /* --- routage & raccourcis --- */
    this.buildNav();
    this.cleanups.push(onScreenChange((screen) => this.show(screen)));
    this.cleanups.push(
      on(window, 'keydown', (event) => this.onKey(event)),
      on(window, 'pagehide', () => this.session.flushNow()),
      on(document, 'visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.session.flushNow();
      }),
      // Le premier geste débloque l'audio (politique autoplay des navigateurs).
      on(document, 'pointerdown', () => this.sound.unlock(), { once: true }),
    );

    this.show(currentScreen());
  }

  /* ------------------------------------------------------------------ */
  /* Navigation                                                        */
  /* ------------------------------------------------------------------ */

  private buildNav(): void {
    clear(this.nav);
    const entries: readonly Screen[] = [
      'lobby',
      ...this.catalog.entries.map((entry) => entry.kind),
    ];
    for (const screen of entries) {
      const link = el('button', 'nav__link');
      link.type = 'button';
      link.textContent = SCREEN_LABELS[screen];
      link.dataset['screen'] = screen;
      on(link, 'click', () => goTo(screen));
      this.nav.appendChild(link);
    }
  }

  private show(screen: Screen): void {
    if (screen === this.screen && this.views.has(screen)) return;

    const previous = this.views.get(this.screen);
    if (previous !== undefined && screen !== this.screen) {
      // Quitter une table la solde : main en cours jouée, tapis remboursé, vol coupé.
      // C'est `View.destroy()` qui porte cette règle, table par table.
      previous.destroy();
      previous.node.remove();
      this.views.delete(this.screen);
    }

    this.screen = screen;
    const view = this.createView(screen);
    this.views.set(screen, view);
    clear(this.stage);
    this.stage.appendChild(view.node);

    for (const link of this.nav.querySelectorAll<HTMLButtonElement>('.nav__link')) {
      link.classList.toggle('is-current', link.dataset['screen'] === screen);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private createView(screen: Screen): View {
    switch (screen) {
      case 'lobby':
        return new LobbyView(this.catalog, this.session, this.events, (kind) => goTo(kind));
      case 'slots': {
        const entry = this.catalog.find('slots');
        if (entry?.kind !== 'slots') throw new Error('Table slots absente du catalogue.');
        return new SlotsView(entry.controller, this.session, this.events);
      }
      case 'blackjack': {
        const entry = this.catalog.find('blackjack');
        if (entry?.kind !== 'blackjack') throw new Error('Table blackjack absente du catalogue.');
        return new BlackjackView(entry.controller, this.session, this.events);
      }
      case 'roulette': {
        const entry = this.catalog.find('roulette');
        if (entry?.kind !== 'roulette') throw new Error('Table roulette absente du catalogue.');
        return new RouletteView(entry.controller, this.session, this.events);
      }
      case 'video-poker': {
        const entry = this.catalog.find('video-poker');
        if (entry?.kind !== 'video-poker') throw new Error('Table poker absente du catalogue.');
        return new VideoPokerView(entry.controller, this.session, this.events);
      }
      case 'mines': {
        const entry = this.catalog.find('mines');
        if (entry?.kind !== 'mines') throw new Error('Table mines absente du catalogue.');
        return new MinesView(entry.controller, this.session, this.events);
      }
      case 'crash': {
        const entry = this.catalog.find('crash');
        if (entry?.kind !== 'crash') throw new Error('Table crash absente du catalogue.');
        return new CrashView(entry.controller, this.session, this.events);
      }
      case 'betting': {
        const entry = this.catalog.find('betting');
        if (entry?.kind !== 'betting') throw new Error('Mur de paris absent du catalogue.');
        return new BettingView(entry.controller, this.session, this.events);
      }
    }
  }

  private onKey(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      return;
    if (this.settings.isOpen || this.bailout.isOpen) return;

    const digits: Record<string, Screen> = { '1': 'lobby', '2': 'slots', '3': 'blackjack' };
    const screen = digits[event.key];
    if (screen !== undefined) {
      goTo(screen);
      event.preventDefault();
      return;
    }

    const view = this.views.get(this.screen);
    if (view?.handleKey?.(event.key) === true) event.preventDefault();
  }

  /* ------------------------------------------------------------------ */
  /* Réglages & cagnotte                                               */
  /* ------------------------------------------------------------------ */

  private buildSettings(): HTMLElement {
    const wrap = div('settings');

    const sound = el('label', 'settings__row');
    const soundInput = el('input', 'settings__input');
    soundInput.type = 'checkbox';
    soundInput.checked = this.session.prefs.sound;
    on(soundInput, 'change', () => {
      this.session.setPreference('sound', soundInput.checked);
      this.sound.setEnabled(soundInput.checked);
    });
    append(sound, soundInput, text('Effets sonores', 'settings__label'));

    const motion = el('label', 'settings__row');
    const motionInput = el('input', 'settings__input');
    motionInput.type = 'checkbox';
    motionInput.checked = this.session.prefs.reducedMotion;
    on(motionInput, 'change', () => {
      this.session.setPreference('reducedMotion', motionInput.checked);
      this.applyMotion();
    });
    append(motion, motionInput, text('Mouvement réduit', 'settings__label'));

    const reset = button('Repartir d’une cagnotte neuve', 'btn btn--danger');
    on(reset, 'click', () => {
      this.session.reset();
      this.events.emit('ui:toast', {
        message: 'Cagnotte redistribuée, compteurs à zéro.',
        tone: 'info',
      });
      this.views.get(this.screen)?.refreshFromOutside?.();
    });

    const note = el('p', 'settings__note');
    note.textContent =
      'Tout est stocké dans ce navigateur (localStorage) : rien n’est envoyé, rien n’est comptable. ' +
      `Le bonus quotidien (${ECONOMY.dailyBonus} jetons) et le renflouage (${ECONOMY.bailoutAmount}) sont gratuits et illimités.`;

    append(wrap, sound, motion, box('settings__actions', reset), note);
    return wrap;
  }

  private buildBailout(): HTMLElement {
    const wrap = div('bailout');
    const line = el('p');
    line.textContent =
      'La cagnotte est vide. Pas de panique : ici, on ne perd jamais rien de réel.';
    const give = button(
      `Renflouer · +${formatChips(ECONOMY.bailoutAmount)} jetons`,
      'btn btn--primary',
    );
    on(give, 'click', () => {
      const granted = this.session.bailout();
      this.events.emit('ui:toast', {
        message: `+${formatChips(granted)} jetons. La table t’attend.`,
        tone: 'gold',
      });
      this.bailoutShown = false;
      this.bailout.close();
      this.views.get(this.screen)?.refreshFromOutside?.();
    });
    const back = button('Retour au hall', 'btn btn--ghost');
    on(back, 'click', () => {
      this.bailout.close();
      goTo('lobby');
    });
    append(wrap, line, box('bailout__actions', give, back));
    return wrap;
  }

  private applyMotion(): void {
    document.documentElement.dataset['motion'] = this.session.prefs.reducedMotion
      ? 'reduced'
      : 'full';
  }

  /* ------------------------------------------------------------------ */
  /* Démarrage                                                         */
  /* ------------------------------------------------------------------ */

  /** Poignée de console : lecture seule, pour inspecter l'état d'une partie. */
  get devtools(): {
    readonly session: CasinoSession;
    readonly catalog: GameCatalog;
    readonly events: EventBus<CasinoEvents>;
  } {
    return { session: this.session, catalog: this.catalog, events: this.events };
  }

  start(): void {
    this.applyMotion();
    document.title = `${BRAND.name} — ${BRAND.tagline}`;

    // Solde trop bas pour la plus petite mise : on propose le renflouage, une seule fois par krach.
    this.events.on('bank:balance', (balance) => {
      this.views.get(this.screen)?.refreshFromOutside?.();
      if (!this.session.canBailout() || Number(balance) >= ECONOMY.minBet) {
        this.bailoutShown = false;
        return;
      }
      if (this.bailoutShown) return;
      this.bailoutShown = true;
      this.bailout.open();
    });
  }

  destroy(): void {
    for (const stop of this.cleanups) stop();
    this.views.get(this.screen)?.destroy();
    this.hud.destroy();
    this.toasts.destroy();
    this.sound.destroy();
    this.session.flushNow();
  }
}
