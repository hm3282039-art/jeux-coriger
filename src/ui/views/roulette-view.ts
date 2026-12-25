import { chips, formatChips, type Chips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import { GameActionError } from '../../core/utils/guards';
import type {
  RouletteController,
  RouletteSnapshot,
} from '../../games/roulette/roulette-controller';
import {
  BET_SPECS,
  ROULETTE,
  pocketColor,
  type BetKind,
  type PlacedBet,
} from '../../games/roulette/config';
import { ALL_BET_KINDS, computeRouletteRtp, americanComparison } from '../../games/roulette/odds';
import { describeIndependence } from '../../games/roulette/engine';
import { append, box, button, clear, div, el, on, setEnabled, text } from '../dom';
import { ChipRack, chipStack } from '../components/chip-rack';
import { paintBanner, resultBanner, rtpBadge, statGrid } from '../components/scoreboard';
import type { View } from './view';

/**
 * Table « La Roue Mirage ».
 *
 * Le tapis reproduit un layout réel, avec ses trois zones : les numéros, les douzaines, les colonnes.
 * Un clic ajoute les jetons du rack à la case visée ; la case garde une seule pile, donc le tapis
 * reste lisible. Rien n'est calculé ici : la vue lit `controller.snapshot`.
 */

const OUTSIDE_CHANCES: readonly { kind: BetKind; label: string }[] = [
  { kind: 'low', label: '1–18' },
  { kind: 'even', label: 'Pair' },
  { kind: 'red', label: 'Rouge' },
  { kind: 'black', label: 'Noir' },
  { kind: 'odd', label: 'Impair' },
  { kind: 'high', label: '19–36' },
];

export class RouletteView implements View {
  readonly node: HTMLElement;

  private readonly rack: ChipRack;
  private readonly spinButton: HTMLButtonElement;
  private readonly clearButton: HTMLButtonElement;
  private readonly banner: HTMLElement;
  private readonly spot: HTMLElement;
  private readonly history: HTMLElement;
  private readonly slipHost: HTMLElement;
  private readonly cells = new Map<string, HTMLButtonElement>();
  private readonly hub: HTMLElement;
  private readonly pocketReadout: HTMLElement;
  private stake: Chips = chips(25);

  constructor(
    private readonly controller: RouletteController,
    private readonly session: CasinoSession,
    _events: EventBus<CasinoEvents>,
  ) {
    const descriptor = controller.descriptor;
    this.node = el('section', 'table', 'table--roulette');
    this.node.dataset['game'] = descriptor.id;

    const head = div('table__head');
    const heading = el('h2', 'table__name');
    heading.textContent = descriptor.name;
    append(
      head,
      heading,
      text(descriptor.tagline, 'table__tagline'),
      rtpBadge(descriptor.theoreticalRtp, descriptor.rtpNote),
    );

    /* --- roue et historique --- */
    this.history = div('wheel-strip');
    const wheel = this.buildWheel();
    this.hub = wheel.hub;
    this.pocketReadout = wheel.readout;
    const stage = box('wheel-stage', wheel.node, this.history);

    /* --- tapis --- */
    const felt = div('felt', 'felt--roulette');
    this.banner = resultBanner('info', 'Pose tes jetons, la boule attend.');
    this.spot = div('felt__spot');

    const layout = div('roulette-layout');
    layout.appendChild(this.zeroCell());
    layout.appendChild(this.numberGrid());
    layout.appendChild(this.outsideRow());
    layout.appendChild(this.dozensRow());
    layout.appendChild(this.columnsColumn());

    append(felt, this.banner, box('felt__table', layout, this.spot));

    /* --- console --- */
    this.rack = new ChipRack({
      limits: controller.limits,
      onPick: (amount) => {
        this.stake = amount;
        this.rack.select(amount);
        this.refresh();
      },
    });

    this.spinButton = button('Lancer la boule', 'btn--primary btn--spin');
    on(this.spinButton, 'click', () => this.guard(() => this.controller.spin()));

    this.clearButton = button('Remettre le tapis', 'btn btn--ghost');
    on(this.clearButton, 'click', () => {
      this.controller.clearSlip();
      this.refresh();
    });

    const console_ = div('console');
    append(console_, this.rack.node, box('console__controls', this.spinButton, this.clearButton));

    /* --- colonne latérale --- */
    this.slipHost = div('slip');
    const sheet = this.sheet();

    append(
      this.node,
      head,
      box('roulette-grid', stage, felt),
      console_,
      box('tables-side', this.slipHost, sheet),
    );
    this.refresh();
  }

  /** La roue : 37 cases dessinées en CSS, la boule tourne via une rotation du moyeu. */
  private buildWheel(): { node: HTMLElement; hub: HTMLElement; readout: HTMLElement } {
    const wheel = div('wheel');
    const rim = div('wheel__rim');
    for (let pocket = 0; pocket < 37; pocket += 1) {
      const notch = div('wheel__notch', `wheel__notch--${pocketColor(pocket)}`);
      notch.style.setProperty('--angle', `${(pocket * 360) / 37}deg`);
      rim.appendChild(notch);
    }
    const hub = div('wheel__hub');
    const readout = el('strong', 'wheel__pocket');
    readout.textContent = '—';
    return { node: box('wheel-wrap', wheel, hub, readout), hub, readout };
  }

  private zeroCell(): HTMLButtonElement {
    const cell = this.numberCell(0);
    cell.classList.add('roulette__cell--zero');
    return cell;
  }

  /** 1 à 36, en trois rangées de douze : l'ordre suit un tapis réel, pas la suite numérique. */
  private numberGrid(): HTMLElement {
    const grid = div('roulette__numbers');
    for (let row = 2; row >= 0; row -= 1) {
      const line = div('roulette__row');
      for (let column = 0; column < 12; column += 1) {
        const pocket = column * 3 + row + 1;
        line.appendChild(this.numberCell(pocket));
      }
      grid.appendChild(line);
    }
    return grid;
  }

  private numberCell(pocket: number): HTMLButtonElement {
    const cell = button(String(pocket), 'roulette__cell');
    cell.classList.add(`roulette__cell--${pocketColor(pocket)}`);
    cell.dataset['key'] = `straight:${pocket}`;
    cell.setAttribute('aria-label', `Plein sur ${pocket}`);
    on(cell, 'click', () => this.place('straight', pocket));
    this.cells.set(`straight:${pocket}`, cell);
    return cell;
  }

  private outsideRow(): HTMLElement {
    const row = div('roulette__outside');
    for (const chance of OUTSIDE_CHANCES) {
      const cell = button(chance.label, 'roulette__chance');
      if (chance.kind === 'red') cell.classList.add('roulette__chance--red');
      if (chance.kind === 'black') cell.classList.add('roulette__chance--black');
      cell.dataset['key'] = chance.kind;
      on(cell, 'click', () => this.place(chance.kind, null));
      this.cells.set(chance.kind, cell);
      row.appendChild(cell);
    }
    return row;
  }

  private dozensRow(): HTMLElement {
    const row = div('roulette__dozens');
    ['1–12', '13–24', '25–36'].forEach((label, index) => {
      const cell = button(label, 'roulette__dozen');
      cell.dataset['key'] = `dozen:${index + 1}`;
      on(cell, 'click', () => this.place('dozen', index + 1));
      this.cells.set(`dozen:${index + 1}`, cell);
      row.appendChild(cell);
    });
    return row;
  }

  private columnsColumn(): HTMLElement {
    const column = div('roulette__columns');
    [1, 2, 3].forEach((value) => {
      const cell = button(`Colonne ${value}`, 'roulette__column');
      cell.dataset['key'] = `column:${value}`;
      on(cell, 'click', () => this.place('column', value));
      this.cells.set(`column:${value}`, cell);
      column.appendChild(cell);
    });
    return column;
  }

  private place(kind: BetKind, value: number | null): void {
    this.guard(() => {
      if (!this.controller.place(kind, value, this.stake)) {
        throw new GameActionError('Case refusée : plafond de table ou solde insuffisant.');
      }
    });
  }

  private sheet(): HTMLElement {
    const sheet = div('sheet');
    const title = el('h3', 'sheet__title');
    title.textContent = 'Chances réelles de la roue';

    const grid = statGrid(
      ALL_BET_KINDS.slice(0, 6).map((kind) => ({
        label: BET_SPECS[kind].label,
        value: `${this.controller.oddsFor(kind).chance} %`,
        hint: `${BET_SPECS[kind].cover} cases sur 37 · paie ${BET_SPECS[kind].net}:1`,
      })),
      'stats stats--roulette',
    );

    const note = el('p', 'sheet__note');
    note.textContent =
      `Retour de la table : ${computeRouletteRtp()} %. ` +
      `Une roulette à double zéro rend ${americanComparison().rtp} % — ${americanComparison().extraLoss} points ` +
      'de plus perdus sur le même jeu, pour une seule case de plus.';

    append(sheet, title, grid, note);
    return sheet;
  }

  private guard(action: () => void): void {
    try {
      action();
    } catch (error) {
      paintBanner(
        this.banner,
        'Coup refusé',
        [error instanceof Error ? error.message : 'Erreur inconnue'],
        'bad',
      );
      return;
    }
    this.refresh();
  }

  private refresh(): void {
    const snapshot = this.controller.snapshot;
    const balance = this.session.balance;

    this.rack.sync(balance);
    this.rack.select(this.stake);
    setEnabled(this.spinButton, snapshot.slip.length > 0 && balance >= Number(ROULETTE.minBet));
    setEnabled(this.clearButton, snapshot.slip.length > 0);
    this.spinButton.textContent =
      snapshot.slip.length === 0
        ? 'Lancer la boule'
        : `Lancer la boule · ${formatChips(snapshot.total)}`;

    for (const [key, cell] of this.cells) {
      const amount = this.controller.amountOn(key);
      cell.classList.toggle('is-staked', amount > 0);
      cell.dataset['stake'] = amount > 0 ? formatChips(chips(amount)) : '';
    }

    this.renderSlip(snapshot.slip, snapshot.total);
    this.renderResult(snapshot);
    this.renderHistory(snapshot.history);
  }

  private renderSlip(slip: readonly PlacedBet[], total: Chips): void {
    clear(this.slipHost);
    const title = el('h3', 'slip__title');
    title.textContent = 'Ton tapis';
    this.slipHost.appendChild(title);

    if (slip.length === 0) {
      this.slipHost.appendChild(
        text('Aucune case jouée. Clique un numéro, une couleur, une douzaine.', 'slip__empty'),
      );
      return;
    }

    const list = el('ul', 'slip__list');
    for (const bet of slip) {
      const line = el('li', 'slip__line');
      const remove = button('×', 'slip__remove');
      remove.setAttribute('aria-label', `Retirer ${bet.label}`);
      on(remove, 'click', () => {
        this.controller.remove(bet.key);
        this.refresh();
      });
      append(
        line,
        text(bet.label, 'slip__label'),
        chipStack(bet.amount, 's'),
        text(formatChips(bet.amount), 'slip__amount'),
        remove,
      );
      list.appendChild(line);
    }

    append(
      this.slipHost,
      list,
      box(
        'slip__total',
        text('Total engagé', 'slip__total-label'),
        text(formatChips(total), 'slip__total-value'),
      ),
    );
  }

  private renderResult(_snapshot: RouletteSnapshot): void {
    const state = this.controller.snapshot;
    const last = state.last;
    if (last === null) {
      paintBanner(this.banner, 'Pose tes jetons, la boule attend.', [], 'info');
      this.pocketReadout.textContent = '—';
      this.pocketReadout.dataset['color'] = 'none';
      return;
    }

    this.pocketReadout.textContent = String(last.pocket);
    this.pocketReadout.dataset['color'] = pocketColor(last.pocket);
    this.hub.style.transform = `rotate(${(-(last.pocket * 360) / 37 + 90).toFixed(2)}deg)`;

    const net = Number(last.totals.paid) - Number(last.totals.staked);
    const winners = last.lines.filter((line) => line.won).map((line) => line.bet.label);
    const independence = describeIndependence(
      state.history.map((entry) => entry.pocket),
      last.pocket,
    );

    paintBanner(
      this.banner,
      `Case ${last.pocket} · ${pocketColor(last.pocket) === 'zero' ? 'zéro, la maison ramasse' : net >= 0 ? 'tu gagnes' : 'tu perds'}`,
      [
        winners.length > 0 ? `Gagnées : ${winners.join(', ')}` : 'Aucune case gagnée.',
        `${net >= 0 ? '+' : ''}${formatChips(chips(Math.abs(net)))} ${net >= 0 ? 'jetons' : 'jetons retirés'}`,
        ...(independence === null ? [] : [independence]),
      ],
      net >= 0 ? 'good' : 'bad',
    );
  }

  private renderHistory(history: readonly { pocket: number; color: string }[]): void {
    clear(this.history);
    if (history.length === 0) {
      this.history.appendChild(text('Historique vide', 'wheel-strip__empty'));
      return;
    }
    for (const entry of history) {
      const dot = div('strip__dot', `strip__dot--${entry.color}`);
      dot.textContent = String(entry.pocket);
      this.history.appendChild(dot);
    }
  }

  refreshFromOutside(): void {
    this.refresh();
  }

  handleKey(key: string): boolean {
    if (key === ' ' || key === 'Enter') {
      if (this.controller.snapshot.slip.length === 0) return false;
      this.guard(() => this.controller.spin());
      return true;
    }
    if (key.toLowerCase() === 'c' || key === 'Backspace') {
      this.controller.clearSlip();
      this.refresh();
      return true;
    }
    return false;
  }

  destroy(): void {
    this.controller.destroy();
  }
}
