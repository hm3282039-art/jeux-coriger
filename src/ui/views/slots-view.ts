import { formatChips, type Chips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { SlotsController } from '../../games/slots/slots-controller';
import { SLOT_SYMBOLS, type SymbolId } from '../../games/slots/config';
import { append, button, clear, div, el, on, setEnabled, text } from '../dom';
import { ChipRack } from '../components/chip-rack';
import { Reel, describeStops, liveRegion } from '../components/reel';
import { paintBanner, resultBanner, rtpBadge, statGrid } from '../components/scoreboard';
import type { SlotSpinResult } from '../../games/slots/engine';
import type { View } from './view';

/**
 * Table « Mirage Reels ».
 *
 * Le flux est volontairement simple : le contrôleur a déjà payé le tour quand l'animation démarre.
 * La vue n'a donc aucun état comptable à gérer — elle ne fait que mettre en scène le résultat.
 */

/** Durée de rotation d'un rouleau : la progressivité crée la tension du troisième. */
const REEL_DURATIONS = [620, 820, 1_040];
const REEL_GAP = 90;
const AUTO_DELAY = 260;

export class SlotsView implements View {
  readonly node: HTMLElement;

  private readonly reels: Reel[];
  private readonly rack: ChipRack;
  private readonly spinButton: HTMLButtonElement;
  private readonly autoButton: HTMLButtonElement;
  private readonly maxButton: HTMLButtonElement;
  private readonly banner: HTMLElement;
  private readonly live: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly stopLine: HTMLElement;

  private busy = false;
  private autoRemaining = 0;
  private autoTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly controller: SlotsController,
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
  ) {
    const descriptor = controller.descriptor;
    this.node = el('section', 'table', 'table--slots');
    this.node.dataset['game'] = descriptor.id;

    // --- Entête
    const head = div('table__head');
    const heading = el('h2', 'table__name');
    heading.textContent = descriptor.name;
    const tagline = text(descriptor.tagline, 'table__tagline');
    append(head, heading, tagline, rtpBadge(descriptor.theoreticalRtp, descriptor.rtpNote));

    // --- Machine
    const machine = div('machine');
    const crown = div('machine__crown');
    crown.textContent = descriptor.name.toUpperCase();
    const cage = div('machine__cage');
    this.reels = [0, 1, 2].map((index) => {
      const reel = new Reel(index, 'cherry');
      cage.appendChild(reel.node);
      return reel;
    });
    this.stopLine = div('machine__stops');
    this.banner = resultBanner('info', 'Choisis une mise et fais tourner.');
    this.live = liveRegion();
    append(machine, crown, cage, this.stopLine, this.banner, this.live);

    // --- Console
    this.rack = new ChipRack({
      limits: controller.limits,
      onPick: (amount) => {
        this.controller.setStake(amount);
        this.refresh();
      },
    });

    this.spinButton = button('Tourner', 'btn--primary btn--spin');
    on(this.spinButton, 'click', () => this.spin());

    this.maxButton = button('Mise max', 'btn btn--ghost');
    on(this.maxButton, 'click', () => {
      const affordable = [...controller.limits.steps]
        .reverse()
        .find((step) => step <= this.session.balance);
      if (affordable !== undefined) {
        this.controller.setStake(affordable);
        this.refresh();
      }
    });

    this.autoButton = button('Auto ×10', 'btn btn--ghost');
    on(this.autoButton, 'click', () => this.toggleAuto());

    const console_ = div('console');
    const stakes = div('console__stakes');
    stakes.appendChild(this.rack.node);
    const controls = div('console__controls');
    append(controls, this.spinButton, this.maxButton, this.autoButton);
    append(console_, stakes, controls);

    // --- Fiche de table
    this.sheet = div('sheet');
    this.renderSheet();

    append(this.node, head, machine, console_, this.sheet);
    this.refresh();
  }

  /** Table de gains + chances calculées : la machine ne garde rien pour elle. */
  private renderSheet(): void {
    const odds = this.controller.chances;
    clear(this.sheet);

    const title = el('h3', 'sheet__title');
    title.textContent = 'Table de gains';
    const table = el('table', 'paytable');

    const caption = el('caption');
    caption.textContent = 'Multiplicateurs appliqués à la mise';
    table.appendChild(caption);

    const head = el('thead');
    const headRow = el('tr');
    for (const label of ['Symbole', 'Paire', 'Triplé', 'Chance du triplé']) {
      const th = el('th');
      th.scope = 'col';
      th.textContent = label;
      headRow.appendChild(th);
    }
    head.appendChild(headRow);
    table.appendChild(head);

    const body = el('tbody');
    for (const row of odds.perSymbol) {
      const symbol: SymbolId = row.symbol;
      const tr = el('tr');

      const nameCell = el('td');
      const glyph = el('span', 'paytable__glyph');
      glyph.style.setProperty('--tint', SLOT_SYMBOLS[symbol].tint);
      glyph.textContent = SLOT_SYMBOLS[symbol].glyph;
      const name = text(SLOT_SYMBOLS[symbol].name, 'paytable__name');
      append(nameCell, glyph, name);

      const pairCell = el('td');
      pairCell.textContent = `×${row.pair}`;
      const tripleCell = el('td', 'paytable__big');
      tripleCell.textContent = `×${row.triple}`;
      const oddsCell = el('td');
      oddsCell.textContent = Number.isFinite(row.tripleOdds)
        ? `1 sur ${row.tripleOdds.toLocaleString('fr-FR')}`
        : '—';

      append(tr, nameCell, pairCell, tripleCell, oddsCell);
      body.appendChild(tr);
    }
    table.appendChild(body);

    const chances = statGrid(
      [
        {
          label: 'fréquence de gain',
          value: `${odds.hitFrequency} %`,
          hint: 'un tour sur ' + (100 / odds.hitFrequency).toFixed(1),
        },
        {
          label: 'triplé',
          value: `1 sur ${odds.tripleOdds.toLocaleString('fr-FR')}`,
          hint: 'tous symboles confondus',
        },
        {
          label: 'sept sacré',
          value: `1 sur ${odds.jackpotOdds.toLocaleString('fr-FR')}`,
          hint: '×450 · le jackpot',
        },
      ],
      'stats stats--sheet',
    );

    const note = el('p', 'sheet__note');
    note.textContent =
      'RTP calculé sur les 216 combinaisons des trois bandes, pas estimé. ' +
      `Sur un grand nombre de tours, la machine rend ${odds.rtp} % des jetons misés — elle est faite pour être perdue lentement, comme une vraie.`;

    append(this.sheet, title, table, chances, note);
  }

  private refresh(): void {
    const balance = this.session.balance;
    this.rack.sync(balance);
    const stake = this.controller.nextStake;
    this.rack.select(stake);

    const playable = !this.busy && balance >= Number(this.controller.limits.min);
    setEnabled(this.spinButton, playable);
    setEnabled(this.maxButton, playable);
    this.spinButton.textContent = this.busy ? 'Ça tourne…' : `Tourner · ${formatChips(stake)}`;
    this.autoButton.textContent =
      this.autoRemaining > 0 ? `Stop auto (${this.autoRemaining})` : 'Auto ×10';
    setEnabled(this.autoButton, !this.busy || this.autoRemaining > 0);
  }

  private spin(): void {
    if (this.busy || this.session.balance < Number(this.controller.limits.min)) return;

    this.busy = true;
    this.refresh();

    let result: SlotSpinResult;
    try {
      result = this.controller.spin();
    } catch (error) {
      this.busy = false;
      this.refresh();
      paintBanner(
        this.banner,
        'Tour impossible',
        [error instanceof Error ? error.message : 'Erreur inconnue'],
        'bad',
      );
      return;
    }

    const symbols = result.landings.map((landing) => landing.symbol);
    this.live.textContent = `Arrêt : ${describeStops(symbols)}. ${result.outcome.headline}.`;

    let stopped = 0;
    result.landings.forEach((landing, index) => {
      const delay = index * REEL_GAP;
      this.reels[index]?.spin(landing.symbol, REEL_DURATIONS[index] ?? 800, delay, () => {
        this.events.emit('ui:sound', 'reel-stop');
        stopped += 1;
        if (stopped === this.reels.length) this.afterSpin(result);
      });
    });
  }

  private afterSpin(result: SlotSpinResult): void {
    const tone =
      result.outcome.verdict === 1 ? (result.win.kind === 'triple' ? 'gold' : 'good') : 'bad';
    paintBanner(this.banner, result.outcome.headline, result.outcome.details, tone);
    this.stopLine.textContent = result.landings
      .map((landing) => SLOT_SYMBOLS[landing.symbol].glyph)
      .join(' ');

    this.busy = false;
    this.refresh();

    if (this.autoRemaining > 0) {
      this.autoRemaining -= 1;
      this.refresh();
      this.autoTimer = setTimeout(() => this.spin(), AUTO_DELAY);
    }
  }

  private toggleAuto(): void {
    if (this.autoRemaining > 0) {
      this.autoRemaining = 0;
      clearTimeout(this.autoTimer);
      this.autoTimer = undefined;
      this.refresh();
      return;
    }
    this.autoRemaining = 10;
    this.refresh();
    if (!this.busy) this.spin();
  }

  /** Le solde a bougé hors d'un tour (bonus, renflouage, reset). */
  refreshFromOutside(): void {
    this.refresh();
  }

  get stake(): Chips {
    return this.controller.nextStake;
  }

  destroy(): void {
    clearTimeout(this.autoTimer);
    this.autoRemaining = 0;
    clear(this.sheet);
  }
}
