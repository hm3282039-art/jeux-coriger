import { SUIT_GLYPH, isRed, type Card } from '../../games/blackjack/deck';
import { append, div, el, text } from '../dom';

/**
 * Rangée de cartes, dessinées en CSS (aucune image).
 *
 * Le composant est incrémental : il ne recrée pas les cartes déjà posées, il ajoute les nouvelles
 * avec leur animation de distribution. Sans ça, chaque clic ferait disparaître et réapparaître la
 * main entière, ce qui serait illisible.
 */
export class CardRow {
  readonly node: HTMLElement;
  private readonly rendered = new Map<string, HTMLElement>();

  constructor(className = 'cards') {
    this.node = div(className);
  }

  /**
   * @param cards cartes à afficher, dans l'ordre
   * @param faceDown nombre de cartes de FIN masquées (la carte cachée du croupier)
   */
  sync(cards: readonly Card[], faceDown = 0): void {
    const visibleUntil = Math.max(0, cards.length - faceDown);

    // On purge les cartes d'une donne précédente (ids absents de la main courante).
    const live = new Set(cards.map((card) => card.id));
    for (const [id, node] of this.rendered) {
      if (!live.has(id)) {
        node.remove();
        this.rendered.delete(id);
      }
    }

    cards.forEach((card, index) => {
      let node = this.rendered.get(card.id);
      const isNew = node === undefined;
      if (node === undefined) {
        node = buildCard(card);
        this.rendered.set(card.id, node);
        this.node.appendChild(node);
      }

      const hidden = index >= visibleUntil;
      node.classList.toggle('card--hidden', hidden);
      // Un jet par position : la stagger d'apparition suit l'ordre réel de distribution.
      if (isNew) {
        node.style.setProperty('--rang', String(index));
        void node.offsetWidth;
        node.classList.add('is-dealt');
      }
    });
  }

  /** Le croupier retourne sa carte : on annime le flip, pas un re-rendu. */
  reveal(): void {
    for (const node of this.rendered.values()) {
      if (node.classList.contains('card--hidden')) {
        node.classList.remove('card--hidden');
        node.classList.add('is-flipped');
      }
    }
  }

  clear(): void {
    this.rendered.clear();
    this.node.replaceChildren();
  }
}

function buildCard(card: Card): HTMLElement {
  const node = el('div', 'card', isRed(card.suit) ? 'card--red' : 'card--black');
  node.dataset['id'] = card.id;
  node.setAttribute('aria-label', `${card.rank} de ${suitName(card.suit)}`);

  const corner = div('card__corner');
  append(corner, text(card.rank, 'card__rank'), text(SUIT_GLYPH[card.suit], 'card__suit'));

  const pip = div('card__pip');
  pip.textContent = SUIT_GLYPH[card.suit];

  const mirror = div('card__corner card__corner--bottom');
  append(mirror, text(card.rank, 'card__rank'), text(SUIT_GLYPH[card.suit], 'card__suit'));

  append(node, corner, pip, mirror, div('card__back'));
  return node;
}

function suitName(suit: Card['suit']): string {
  switch (suit) {
    case 'spade':
      return 'pique';
    case 'heart':
      return 'cœur';
    case 'diamond':
      return 'carreau';
    case 'club':
      return 'trèfle';
  }
}
