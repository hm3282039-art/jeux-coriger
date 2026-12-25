import { ECONOMY } from '../../config';
import { chips, formatChips, type Chips } from '../../core/money/chips';
import type { BetLimits } from '../../games/game-contract';
import { append, button, div, on, text } from '../dom';

/** Couleur de jeton par dénomination — la lecture d'un rack réel. */
const CHIP_TINTS: Record<number, [string, string]> = {
  10: ['#2f7fb8', '#0d3c5c'],
  25: ['#3f9c6d', '#12472f'],
  50: ['#b8763f', '#5c3312'],
  100: ['#b8463f', '#5c1714'],
  250: ['#8b5cc4', '#3d2160'],
  500: ['#c9a24b', '#5c4310'],
};

export interface ChipRackOptions {
  readonly limits: BetLimits;
  readonly onPick: (amount: Chips) => void;
}

/**
 * Rack de jetons : le joueur choisit une mise, il ne tape pas un montant.
 *
 * Contraintes intégrées : un jeton plus gros que le solde est désactivé, et la sélection est
 * toujours ramenée sur un palier légal de la table (`snapStake`).
 */
export class ChipRack {
  readonly node: HTMLElement;

  private readonly chips: { amount: Chips; node: HTMLButtonElement }[] = [];
  private readonly readout: HTMLElement;
  private selected: Chips;

  constructor(options: ChipRackOptions) {
    this.node = div('rack');
    this.selected = options.limits.min;

    const tray = div('rack__tray');
    const usable = options.limits.steps.filter((step) =>
      (ECONOMY.denominations as readonly number[]).includes(step),
    );
    const palette = usable.length >= 3 ? usable : options.limits.steps;

    for (const amount of palette) {
      const [tint, shade] = CHIP_TINTS[amount] ?? CHIP_TINTS[50] ?? ['#888', '#333'];
      const chip = button('', 'chip');
      chip.dataset['value'] = String(amount);
      chip.style.setProperty('--tint', tint);
      chip.style.setProperty('--shade', shade);
      chip.setAttribute('aria-label', `Miser ${amount} jetons`);
      chip.appendChild(text(formatChips(amount), 'chip__value'));
      on(chip, 'click', () => options.onPick(chips(amount)));
      this.chips.push({ amount, node: chip });
      tray.appendChild(chip);
    }

    this.readout = div('rack__readout');
    append(this.node, tray, this.readout);
  }

  /** Solde courant : tout jeton inabordable est désactivé, la sélection est recalée. */
  sync(balance: Chips): Chips {
    for (const entry of this.chips) {
      const affordable = entry.amount <= balance;
      entry.node.disabled = !affordable;
      entry.node.classList.toggle('is-selected', entry.amount === this.selected);
    }

    if (this.selected > balance) {
      const fallback = [...this.chips].reverse().find((entry) => entry.amount <= balance);
      if (fallback !== undefined) this.selected = fallback.amount;
    }

    this.readout.textContent = '';
    append(
      this.readout,
      text('mise ', 'rack__key'),
      text(formatChips(this.selected), 'rack__value'),
    );
    return this.selected;
  }

  select(amount: Chips): void {
    if (this.chips.some((entry) => entry.amount === amount)) this.selected = amount;
  }

  get value(): Chips {
    return this.selected;
  }
}

/** Pile de jetons posée sur la table : décomposition gloutonne de la mise, 6 jetons max. */
export function chipStack(stake: Chips, size = 'm'): HTMLElement {
  const stack = div(`chipstack chipstack--${size}`);
  let left = Number(stake);
  const picks: number[] = [];

  for (const denomination of [...ECONOMY.denominations].reverse()) {
    while (left >= denomination && picks.length < 6) {
      picks.push(denomination);
      left -= denomination;
    }
  }

  if (picks.length === 0) picks.push(ECONOMY.denominations[0] ?? 10);

  picks.forEach((value, index) => {
    const [tint, shade] = CHIP_TINTS[value] ?? CHIP_TINTS[50] ?? ['#888', '#333'];
    const chip = div('chipstack__chip');
    chip.style.setProperty('--tint', tint);
    chip.style.setProperty('--shade', shade);
    chip.style.setProperty('--rang', String(index));
    stack.appendChild(chip);
  });

  return stack;
}
