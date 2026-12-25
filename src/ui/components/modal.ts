import { append, button, clear, div, el, on, text, wrap } from '../dom';

/**
 * Fenêtre modale générique, posée sur l'élément natif `<dialog>`.
 *
 * `<dialog>` nous donne gratuitement le focus piégé, la fermeture par Échap et l'inertie du fond :
 * le réimplémenter à la main serait du code en plus pour un résultat moindre.
 */
export class Modal {
  readonly node: HTMLDialogElement;

  private readonly title: HTMLElement;
  private readonly body: HTMLElement;

  constructor(label: string) {
    this.node = el('dialog', 'modal');
    this.node.setAttribute('aria-label', label);

    const panel = div('modal__panel');
    const head = div('modal__head');
    this.title = el('h2', 'modal__title');
    const close = button('Fermer', 'btn btn--ghost modal__close');
    on(close, 'click', () => this.close());
    append(head, this.title, close);

    this.body = div('modal__body');
    append(panel, head, this.body);
    this.node.appendChild(panel);

    // Clic hors du panneau : on ferme, comme dans une fenêtre système.
    on(this.node, 'click', (event) => {
      if (event.target === this.node) this.close();
    });
  }

  setTitle(value: string): void {
    this.title.textContent = value;
  }

  setBody(...children: readonly Node[]): void {
    clear(this.body);
    append(this.body, ...children);
  }

  /** Corps construit à la volée depuis du texte simple (règles, chances). */
  setList(items: readonly string[], className = 'rules'): void {
    clear(this.body);
    const list = el('ul', className);
    for (const item of items) list.appendChild(wrap('li', undefined, text(item)));
    this.body.appendChild(list);
  }

  open(): void {
    if (this.node.open) return;
    if (typeof this.node.showModal === 'function') this.node.showModal();
    else this.node.setAttribute('open', ''); // navigateurs sans <dialog> : on retombe sur l'attribut
  }

  close(): void {
    if (!this.node.open) return;
    if (typeof this.node.close === 'function') this.node.close();
    else this.node.removeAttribute('open');
  }

  get isOpen(): boolean {
    return this.node.open;
  }
}
