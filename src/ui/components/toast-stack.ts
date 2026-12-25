import { append, clear, div, el, text } from '../dom';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';

interface ToastSpec {
  readonly message: string;
  readonly tone: 'info' | 'good' | 'bad' | 'gold';
  readonly durationMs?: number | undefined;
}

const MAX_VISIBLE = 4;

/**
 * Pile de notifications.
 *
 * Alimentée uniquement par l'événement `ui:toast` : les moteurs de jeu peuvent donc signaler un
 * gain sans connaître l'existence de ce composant.
 */
export class ToastStack {
  readonly node: HTMLElement;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(events: EventBus<CasinoEvents>) {
    this.node = el('ul', 'toasts');
    this.node.setAttribute('aria-live', 'polite');
    this.node.setAttribute('aria-label', 'Annonces du casino');

    events.on('ui:toast', (toast: ToastSpec) => this.push(toast));
  }

  private push(spec: ToastSpec): void {
    const item = div('toast', `toast--${spec.tone}`);
    item.setAttribute('role', 'status');
    append(item, text(spec.message, 'toast__message'));
    this.node.appendChild(item);

    while (this.node.children.length > MAX_VISIBLE) {
      this.node.firstElementChild?.remove();
    }

    const duration = spec.durationMs ?? (spec.tone === 'gold' ? 4_200 : 2_600);
    const timer = setTimeout(() => {
      item.classList.add('is-leaving');
      this.timers.delete(timer);
      setTimeout(() => item.remove(), 320);
    }, duration);
    this.timers.add(timer);
  }

  destroy(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    clear(this.node);
  }
}
