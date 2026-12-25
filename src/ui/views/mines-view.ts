import { formatChips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { MinesController } from '../../games/mines/mines-controller';
import { MINES, exactRtp, labelFor, multiplierFor } from '../../games/mines/config';
import { isBusted, tileState } from '../../games/mines/engine';
import { append, box, button, clear, div, el, on, setEnabled, text } from '../dom';
import { ChipRack } from '../components/chip-rack';
import { paintBanner, resultBanner, rtpBadge, statGrid } from '../components/scoreboard';
import type { View } from './view';

/**
 * Table « Champ de Mines ».
 *
 * La grille est un pavage de 25 boutons, rendus à partir du seul état du moteur. Les bombes ne sont
 * jamais demandées avant la fin du tour : `tileState` ne répond que par « visible / caché / sûre »,
 * donc tricher depuis la console exigerait de lire le contrôleur, pas l'interface.
 */

export class MinesView implements View {
  readonly node: HTMLElement;

  private readonly rack: ChipRack;
  private readonly grid: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly startButton: HTMLButtonElement;
  private readonly cashButton: HTMLButtonElement;
  private readonly minePicker: HTMLElement;
  private readonly ladder: HTMLElement;
  private readonly current: HTMLElement;

  constructor(
    private readonly controller: MinesController,
    private readonly session: CasinoSession,
    _events: EventBus<CasinoEvents>,
  ) {
    const descriptor = controller.descriptor;
    this.node = el('section', 'table', 'table--mines');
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

    this.banner = resultBanner('info', 'Règle tes bombes, mise, puis retourne une case.');
    this.grid = div('mines__grid');
    this.buildGrid();

    this.current = div('mines__current');
    const felt = div('felt', 'felt--mines');
    append(felt, this.banner, box('mines__board', this.current, this.grid));

    /* --- réglage des bombes --- */
    this.minePicker = div('mine-picker');
    this.buildMinePicker();

    this.rack = new ChipRack({
      limits: controller.limits,
      onPick: (amount) => {
        this.controller.setStake(amount);
        this.refresh();
      },
    });

    this.startButton = button('Lancer la grille', 'btn--primary');
    on(this.startButton, 'click', () => this.guard(() => this.controller.start()));

    this.cashButton = button('Encaisser', 'btn btn--cash');
    on(this.cashButton, 'click', () => this.guard(() => this.controller.cashout()));

    const fold = button('Abandonner la grille', 'btn btn--ghost');
    on(fold, 'click', () => this.guard(() => this.controller.fold()));

    const console_ = div('console');
    append(
      console_,
      this.rack.node,
      box('console__controls', this.startButton, this.cashButton, fold),
    );

    this.ladder = div('ladder');
    const sheet = this.infoSheet();
    append(
      this.node,
      head,
      this.minePicker,
      felt,
      console_,
      box('tables-side', this.ladder, sheet),
    );
    this.refresh();
  }

  private buildGrid(): void {
    for (let tile = 0; tile < MINES.tiles; tile += 1) {
      const cell = button('', 'mine');
      cell.dataset['tile'] = String(tile);
      cell.setAttribute('aria-label', `Case ${tile + 1}`);
      on(cell, 'click', () => this.guard(() => this.controller.click(tile)));
      this.grid.appendChild(cell);
    }
  }

  private buildMinePicker(): void {
    const label = text('Bombes sur la grille', 'mine-picker__label');
    const row = div('mine-picker__options');
    for (const count of MINES.mineOptions) {
      const option = button(String(count), 'mine-option');
      option.dataset['count'] = String(count);
      option.setAttribute(
        'aria-label',
        `${count} bombes · palier max ${multiplierFor(count, MINES.tiles - count).toFixed(2)}×`,
      );
      on(option, 'click', () => {
        this.guard(() => this.controller.setMines(count));
        this.refresh();
      });
      row.appendChild(option);
    }
    append(this.minePicker, label, row);
  }

  /** Paliers : multiplicateur, et le retour réellement calculé (l'arrondi coûte des centièmes). */
  private renderLadder(): void {
    const snapshot = this.controller.snapshot;
    clear(this.ladder);
    const title = el('h3', 'ladder__title');
    title.textContent = `Paliers · ${snapshot.mines} bombe${snapshot.mines > 1 ? 's' : ''}`;

    const rows = div('ladder__rows');
    const max = Math.min(MINES.tiles - snapshot.mines, 10);
    for (let picks = 1; picks <= max; picks += 1) {
      const row = div('ladder__row');
      if (picks === snapshot.picks) row.classList.add('is-current');
      append(
        row,
        text(labelFor(picks), 'ladder__label'),
        text(`${multiplierFor(snapshot.mines, picks).toFixed(2)}×`, 'ladder__value'),
        text(`${exactRtp(snapshot.mines, picks)} %`, 'ladder__rtp'),
      );
      rows.appendChild(row);
    }

    const note = el('p', 'ladder__note');
    note.textContent =
      'Le retour indiqué vient de la probabilité exacte de survivre au palier, fois le multiplicateur ' +
      'arrondi à la baisse. Il ne dépend pas du nombre de bombes.';

    append(this.ladder, title, rows, note);
  }

  private infoSheet(): HTMLElement {
    const sheet = div('sheet');
    const title = el('h3', 'sheet__title');
    title.textContent = 'Ce que la grille ne change pas';
    const snapshot = this.controller.snapshot;
    const grid = statGrid(
      [
        {
          label: 'survie au 1er clic',
          value: `${Math.round(((MINES.tiles - snapshot.mines) / MINES.tiles) * 100)} %`,
          hint: `${MINES.tiles - snapshot.mines} cases sûres sur ${MINES.tiles}`,
        },
        {
          label: 'retour du palier',
          value: `${exactRtp(snapshot.mines, Math.max(1, snapshot.picks))} %`,
          hint: 'multiplicateur × probabilité',
        },
        {
          label: 'cases restantes',
          value: String(this.controller.safeTilesLeft),
          hint: 'avant la fin de la grille',
        },
      ],
      'stats stats--mines',
    );
    const note = el('p', 'sheet__note');
    note.textContent =
      'Une grille à 24 bombes ou à 1 bombe : le calcul donne le même retour. Ce que tu changes, ' +
      'c’est seulement la brutalité de la variance.';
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
    this.rack.select(this.controller.nextStake);

    for (const option of this.minePicker.querySelectorAll<HTMLButtonElement>('.mine-option')) {
      const count = Number(option.dataset['count']);
      option.classList.toggle('is-selected', count === snapshot.mines);
      setEnabled(option, !snapshot.running);
    }

    const cells = this.grid.querySelectorAll<HTMLButtonElement>('.mine');
    cells.forEach((cell) => {
      const tile = Number(cell.dataset['tile']);
      const state =
        snapshot.running || isBusted(snapshot.board) ? tileState(snapshot.board, tile) : 'hidden';
      cell.dataset['state'] = snapshot.running ? state : 'hidden';
      setEnabled(cell, snapshot.running && state === 'hidden');
      cell.textContent =
        snapshot.running && state === 'safe'
          ? '✦'
          : snapshot.running && tile === snapshot.board.exploded
            ? '✱'
            : '';
      if (!snapshot.running) cell.textContent = '';
    });

    setEnabled(
      this.startButton,
      !snapshot.running && balance >= Number(this.controller.limits.min),
    );
    this.startButton.textContent = snapshot.running
      ? 'Grille en cours'
      : `Lancer · ${formatChips(this.controller.nextStake)}`;

    setEnabled(this.cashButton, snapshot.running && snapshot.picks > 0);
    this.cashButton.textContent =
      snapshot.picks > 0
        ? `Encaisser ${snapshot.multiplier.toFixed(2)}× · ${formatChips(snapshot.cashout)}`
        : 'Encaisser';

    this.current.textContent = snapshot.running
      ? `${labelFor(snapshot.picks)} · ${snapshot.multiplier.toFixed(2)}× · prochain ${snapshot.nextMultiplier.toFixed(2)}×`
      : '';

    this.renderLadder();
    this.renderBanner(snapshot.running);
  }

  private renderBanner(running: boolean): void {
    const snapshot = this.controller.snapshot;
    if (running) {
      paintBanner(
        this.banner,
        `Grille à ${snapshot.mines} bombe${snapshot.mines > 1 ? 's' : ''}`,
        [
          `${formatChips(snapshot.stake)} jetons engagés`,
          `${this.controller.safeTilesLeft} cases sûres encore sur la table`,
        ],
        'gold',
      );
      return;
    }
    if (snapshot.lastCashout > 0) {
      paintBanner(
        this.banner,
        'Retrait encaissé',
        [`+${formatChips(snapshot.lastCashout)} jetons`],
        'good',
      );
      return;
    }
    if (snapshot.hands > 0) {
      paintBanner(
        this.banner,
        'Grille explosée',
        ['La mise est perdue. Une nouvelle grille est prête.'],
        'bad',
      );
      return;
    }
    paintBanner(this.banner, 'Règle tes bombes, mise, puis retourne une case.', [], 'info');
  }

  refreshFromOutside(): void {
    this.refresh();
  }

  handleKey(key: string): boolean {
    if (key === ' ' || key === 'Enter') {
      const snapshot = this.controller.snapshot;
      if (snapshot.running && snapshot.picks > 0) this.guard(() => this.controller.cashout());
      else if (!snapshot.running) this.guard(() => this.controller.start());
      return true;
    }
    const digit = Number.parseInt(key, 10);
    if (!Number.isNaN(digit) && digit >= 1 && digit <= 9) {
      const index = key === '0' ? 9 : digit - 1;
      if (index < MINES.tiles) this.guard(() => this.controller.click(index));
      return true;
    }
    return false;
  }

  destroy(): void {
    this.controller.destroy();
  }
}
