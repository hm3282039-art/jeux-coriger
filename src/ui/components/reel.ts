import { SLOT_SYMBOLS, SLOT_SYMBOL_ORDER, type SymbolId } from '../../games/slots/config';
import { div, el } from '../dom';

/**
 * Un rouleau de la machine.
 *
 * Technique : la bande est une colonne de symboles qu'on translate de haut en bas. Le symbole
 * demandé est posé en bout de course, et le rouleau part de la position où il se trouvait déjà —
 * donc pas de saut visuel entre deux tours. Une `transition` CSS suffit : aucune boucle
 * `requestAnimationFrame` à gérer, et le respect de « mouvement réduit » se fait dans la feuille
 * de style (la durée tombe à ~0, le résultat s'affiche instantanément).
 */
export class Reel {
  readonly node: HTMLElement;

  private readonly strip: HTMLElement;
  private current: SymbolId;
  private spinning = false;

  constructor(
    private readonly index: number,
    start: SymbolId = 'cherry',
  ) {
    this.node = div('reel');
    this.node.dataset['reel'] = String(index);
    this.strip = div('reel__strip');
    this.node.appendChild(this.strip);
    this.current = start;
    this.renderStatic();
  }

  /** Remplit la bande de symboles décoratifs, le bon à la fin, puis lance la translation. */
  spin(target: SymbolId, durationMs: number, delayMs: number, onStop: () => void): void {
    const fillerCount = 10 + this.index * 4;
    const sequence: SymbolId[] = [this.current];
    for (let i = 0; i < fillerCount; i += 1) {
      sequence.push(nextDecorative(sequence[sequence.length - 1] ?? target));
    }
    sequence.push(target);

    this.strip.replaceChildren(...sequence.map((symbol) => symbolTile(symbol, false)));
    this.strip.style.transition = 'none';
    this.strip.style.transform = 'translateY(0)';
    void this.strip.offsetHeight; // reflow : la position de départ doit être peinte avant

    this.strip.style.transition = `transform ${durationMs}ms cubic-bezier(0.12, 0.72, 0.16, 1) ${delayMs}ms`;
    const distance = (sequence.length - 1) * SYMBOL_HEIGHT;
    this.strip.style.transform = `translateY(-${distance}px)`;
    this.node.classList.add('is-spinning');
    this.spinning = true;

    const settle = () => {
      if (!this.spinning) return;
      this.spinning = false;
      this.node.classList.remove('is-spinning');
      this.node.classList.add('is-landing');
      this.current = target;
      this.renderStatic();
      setTimeout(() => this.node.classList.remove('is-landing'), 260);
      onStop();
    };

    // `transitionend` peut ne pas arriver (onglet en arrière-plan) : le timer reste la référence.
    setTimeout(settle, durationMs + delayMs + 40);
  }

  /** État au repos : un symbole net, centré. */
  private renderStatic(): void {
    this.strip.style.transition = 'none';
    this.strip.style.transform = 'translateY(0)';
    this.strip.replaceChildren(symbolTile(this.current, true));
  }

  get isSpinning(): boolean {
    return this.spinning;
  }

  /** Alignement final : symboles à afficher dans la payline de contrôle. */
  get settled(): SymbolId {
    return this.current;
  }
}

/** Hauteur d'une tuile, en CSS. Elle doit rester synchronisée avec `--hauteur-symbole`. */
const SYMBOL_HEIGHT = 104;

/** Rotation décorative dans l'ordre des symboles : aucun tirage, aucune dépendance à l'azur. */
function nextDecorative(previous: SymbolId): SymbolId {
  const position = SLOT_SYMBOL_ORDER.indexOf(previous);
  return SLOT_SYMBOL_ORDER[(position + 1) % SLOT_SYMBOL_ORDER.length] ?? previous;
}

function symbolTile(symbol: SymbolId, primary: boolean): HTMLElement {
  const tile = div('symbol', primary ? 'symbol--net' : 'symbol--flou');
  tile.dataset['symbol'] = symbol;
  tile.style.setProperty('--tint', SLOT_SYMBOLS[symbol].tint);
  tile.textContent = SLOT_SYMBOLS[symbol].glyph;
  tile.setAttribute('aria-hidden', 'true');
  return tile;
}

/** Nom lisible pour le lecteur d'écran de la machine. */
export function describeStops(symbols: readonly SymbolId[]): string {
  return symbols.map((symbol) => SLOT_SYMBOLS[symbol].name).join(', ');
}

export function liveRegion(): HTMLElement {
  const node = el('p', 'sr-only', 'reels__live');
  node.setAttribute('aria-live', 'polite');
  return node;
}
