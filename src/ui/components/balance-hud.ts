import { BRAND } from '../../config';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import { formatChips, type Chips } from '../../core/money/chips';
import { append, box, div, el, text } from '../dom';

/**
 * Bandeau de solde, niveau et position nette.
 *
 * Il ne calcule rien : il écoute `bank:balance` et `progress:level`. Aucune table ne peut donc
 * afficher un solde faux, ni même déclencher un rendu.
 */
export class BalanceHud {
  readonly node: HTMLElement;

  private readonly amount: HTMLElement;
  private readonly delta: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly label: HTMLElement;
  private readonly net: HTMLElement;

  private previousBalance: Chips | undefined;
  private deltaTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(session: CasinoSession, events: EventBus<CasinoEvents>) {
    this.node = div('hud');

    const purse = div('hud__purse');
    this.amount = el('strong', 'hud__amount');
    this.delta = el('span', 'hud__delta');
    this.delta.setAttribute('aria-hidden', 'true');
    append(purse, text(BRAND.currencyShort, 'hud__unit'), this.amount, this.delta);

    const level = div('hud__level');
    this.fill = div('hud__fill');
    const bar = div('hud__bar');
    bar.appendChild(this.fill);
    this.label = text('', 'hud__level-label');
    this.net = el('strong', 'hud__net-value');
    append(level, bar, this.label, box('hud__net', text('position', 'hud__net-key'), this.net));

    append(this.node, purse, level);

    events.on('bank:balance', (balance) => this.onBalance(session, balance));
    events.on('progress:level', () => this.render(session));

    this.previousBalance = session.balance;
    this.render(session);
  }

  private onBalance(session: CasinoSession, balance: Chips): void {
    this.amount.textContent = formatChips(balance);
    const previous = this.previousBalance ?? balance;
    this.previousBalance = balance;

    const delta = Number(balance) - Number(previous);
    if (delta !== 0) this.flash(delta);
    this.render(session);
  }

  /** Petite étiquette flottante +120 / −50, effacée au bout de 1,8 s. */
  private flash(delta: number): void {
    this.delta.textContent = `${delta > 0 ? '+' : '−'}${formatChips(Math.abs(delta))}`;
    this.delta.classList.toggle('hud__delta--up', delta > 0);
    this.delta.classList.toggle('hud__delta--down', delta < 0);

    this.delta.classList.remove('is-animating');
    void this.delta.offsetWidth; // reflow forcé : sans lui, l'animation ne repart pas
    this.delta.classList.add('is-animating');

    clearTimeout(this.deltaTimer);
    this.deltaTimer = setTimeout(() => {
      this.delta.textContent = '';
    }, 1_800);
  }

  private render(session: CasinoSession): void {
    const level = session.level;
    const stats = session.statistics;

    this.amount.textContent = formatChips(session.balance);
    this.fill.style.width = `${Math.round(level.ratio * 100)}%`;
    this.label.textContent = `Niveau ${level.level} · ${level.title}`;

    const net = Number(stats.paid) - Number(stats.wagered);
    this.net.textContent = `${net > 0 ? '+' : net < 0 ? '−' : ''}${formatChips(Math.abs(net))}`;
    this.net.classList.toggle('is-positive', net > 0);
    this.net.classList.toggle('is-negative', net < 0);
  }

  destroy(): void {
    clearTimeout(this.deltaTimer);
  }
}
