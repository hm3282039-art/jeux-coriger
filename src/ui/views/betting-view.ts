import { formatChips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { BettingController } from '../../games/betting/betting-controller';
import { BOOK_MARGIN, probabilitiesTotal } from '../../games/betting/fixtures';
import { parlayRtp, singleBetRtp } from '../../games/betting/engine';
import { append, box, button, clear, div, el, on, setEnabled, text } from '../dom';
import { ChipRack } from '../components/chip-rack';
import { paintBanner, resultBanner, rtpBadge, statGrid } from '../components/scoreboard';
import type { View } from './view';

/**
 * Le Mur des Paris.
 *
 * Chaque affiche montre trois nombres côte à côte : la cote, la probabilité qu'elle implique, la
 * probabilité réelle annoncée. C'est exactement ce qu'un vrai bookmaker refuse d'afficher ensemble,
 * et c'est toute la raison d'être de ce mur.
 */

export class BettingView implements View {
  readonly node: HTMLElement;

  private readonly rack: ChipRack;
  private readonly banner: HTMLElement;
  private readonly board: HTMLElement;
  private readonly slip: HTMLElement;
  private readonly placeButton: HTMLButtonElement;
  private readonly clearButton: HTMLButtonElement;

  constructor(
    private readonly controller: BettingController,
    private readonly session: CasinoSession,
    _events: EventBus<CasinoEvents>,
  ) {
    const descriptor = controller.descriptor;
    this.node = el('section', 'table', 'table--betting');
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

    this.banner = resultBanner(
      'info',
      'Aucune rencontre réelle. Choisis une issue : la cote t’affiche son calcul.',
    );
    this.board = div('wall');
    this.buildBoard();

    this.rack = new ChipRack({
      limits: controller.limits,
      onPick: (amount) => {
        this.controller.setStake(amount);
        this.refresh();
      },
    });

    this.placeButton = button('Valider le ticket', 'btn--primary');
    on(this.placeButton, 'click', () => this.guard(() => this.controller.place()));

    this.clearButton = button('Vider le bulletin', 'btn btn--ghost');
    on(this.clearButton, 'click', () => {
      this.controller.clearSlip();
      this.refresh();
    });

    this.slip = div('ticketslip');
    const console_ = div('console');
    append(console_, this.rack.node, box('console__controls', this.placeButton, this.clearButton));

    const sheet = this.infoSheet();
    append(
      this.node,
      head,
      box('wall-layout', this.board, this.slip),
      console_,
      box('tables-side', sheet),
    );
    this.refresh();
  }

  /** Les affiches : une carte par épreuve, une ligne par issue. */
  private buildBoard(): void {
    const snapshot = this.controller.snapshot;
    clear(this.board);

    for (const fixture of snapshot.fixtures) {
      const card = el('article', 'fixture');
      const top = div('fixture__top');
      append(
        top,
        text(fixture.discipline, 'fixture__discipline'),
        text(`${fixture.home} — ${fixture.away}`, 'fixture__teams'),
        text(fixture.moment, 'fixture__moment'),
      );

      const rows = div('fixture__rows');
      for (const selection of fixture.selections) {
        const price = this.controller.price(fixture.id, selection.id);
        if (price === null) continue;
        const row = button('', 'odd');
        row.dataset['fixture'] = fixture.id;
        row.dataset['selection'] = selection.id;
        append(
          row,
          text(selection.label, 'odd__label'),
          box(
            'odd__numbers',
            text(`${price.odds.toFixed(2)}`, 'odd__value'),
            text(`${price.trueProbability} %`, 'odd__true'),
          ),
        );
        on(row, 'click', () => {
          this.guard(() => this.controller.toggle(fixture.id, selection.id));
        });
        rows.appendChild(row);
      }

      const footer = text(
        `Surcote ${this.controller.overroundFor(fixture.id)} % · probabilités annoncées ${probabilitiesTotal(fixture)}`,
        'fixture__margin',
      );
      append(card, top, rows, footer);
      this.board.appendChild(card);
    }
  }

  /** Le bulletin : jambes, cote combinée, probabilités, retour attendu. */
  private renderSlip(): void {
    const snapshot = this.controller.snapshot;
    clear(this.slip);

    const title = el('h3', 'ticketslip__title');
    title.textContent = 'Ton bulletin';
    this.slip.appendChild(title);

    if (snapshot.slip.length === 0) {
      this.slip.appendChild(text('Aucune jambe. Clique une cote sur le mur.', 'ticketslip__empty'));
      return;
    }

    const list = el('ul', 'ticketslip__legs');
    snapshot.quote.legs.forEach((leg, index) => {
      const item = el('li', 'ticketslip__leg');
      append(
        item,
        text(`${index + 1}. ${leg.label}`, 'ticketslip__leg-label'),
        text(`${leg.odds.toFixed(2)}`, 'ticketslip__leg-odds'),
        text(`${leg.trueProbability} % réel`, 'ticketslip__leg-true'),
      );
      list.appendChild(item);
    });

    const legs = snapshot.quote.legs.length;
    const summary = statGrid(
      [
        {
          label: 'cote combinée',
          value: snapshot.quote.combinedOdds.toFixed(2),
          hint: `${legs} jambe${legs > 1 ? 's' : ''}`,
        },
        {
          label: 'probabilité réelle',
          value: `${snapshot.quote.trueProbability} %`,
          hint: `la cote implique ${snapshot.quote.implied} %`,
        },
        {
          label: 'retour attendu',
          value: `${snapshot.quote.rtp} %`,
          hint: legs > 1 ? `une jambe coûte ${singleBetRtp()} % de retour` : 'simple',
        },
        {
          label: 'gain potentiel',
          value: formatChips(Math.floor(Number(snapshot.stake) * snapshot.quote.combinedOdds)),
          hint: `mise ${formatChips(snapshot.stake)}`,
        },
      ],
      'stats stats--slip',
    );

    const warning = el('p', 'ticketslip__warning');
    warning.textContent =
      legs > 1
        ? `Chaque jambe ajoute la marge : ${legs} jambes = ${parlayRtp(legs)} % de retour, contre ${singleBetRtp()} % pour un pari simple. Le combiné est plus cher, pas plus intelligent.`
        : `Une seule jambe, donc ${singleBetRtp()} % de retour : la marge de ${Math.round(BOOK_MARGIN * 100)} % est dans la cote, pas dans le tirage.`;

    append(this.slip, list, summary, warning);
  }

  private infoSheet(): HTMLElement {
    const sheet = div('sheet');
    const title = el('h3', 'sheet__title');
    title.textContent = 'Comment une cote est fabriquée';

    const list = el('ol', 'how');
    for (const line of [
      'Le bookmaker part d’une probabilité, ici annoncée : 46 % pour Les Brumes.',
      'Il la déforme de sa marge : 46 % × 1,08 = 49,7 % de probabilité implicite.',
      'Il affiche l’inverse : 1 / 0,497 = 2,01. Tu touches 2,01 fois ta mise si ça passe.',
      `Résultat : 1 / 1,08 = ${singleBetRtp()} % de retour, sur chaque jambe, sur chaque épreuve.`,
      'Un combiné multiplie les cotes ET les marges : deux jambes, 85,7 % ; trois, 79,4 %.',
    ]) {
      const item = el('li');
      item.textContent = line;
      list.appendChild(item);
    }

    const note = el('p', 'sheet__note');
    note.textContent =
      'Les rencontres de ce mur sont inventées, les résultats tirés dans les probabilités annoncées. ' +
      'Personne n’a d’information : c’est le seul endroit où tu peux vérifier que tu n’en as pas non plus.';

    append(sheet, title, list, note);
    return sheet;
  }

  private guard(action: () => void): void {
    try {
      action();
    } catch (error) {
      paintBanner(
        this.banner,
        'Ticket refusé',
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

    const selected = new Set(
      snapshot.slip.map((entry) => `${entry.fixtureId}:${entry.selectionId}`),
    );
    for (const row of this.board.querySelectorAll<HTMLButtonElement>('.odd')) {
      const key = `${row.dataset['fixture']}:${row.dataset['selection']}`;
      row.classList.toggle('is-selected', selected.has(key));
    }

    setEnabled(
      this.placeButton,
      snapshot.slip.length > 0 && balance >= Number(this.controller.limits.min),
    );
    setEnabled(this.clearButton, snapshot.slip.length > 0);
    this.placeButton.textContent =
      snapshot.slip.length === 0
        ? 'Valider le ticket'
        : `Valider · ${formatChips(this.controller.nextStake)}`;

    this.renderSlip();
    this.renderResult();
  }

  private renderResult(): void {
    const last = this.controller.snapshot.last;
    if (last === null) return;

    const details = last.legs.map(
      (outcome) => `${outcome.winner.label} · ${outcome.won ? 'pris' : 'manqué'}`,
    );
    paintBanner(
      this.banner,
      last.won ? 'Ticket gagnant' : 'Ticket perdant',
      [...details, `Retour ${formatChips(last.payout)} jetons`],
      last.won ? 'good' : 'bad',
    );
  }

  refreshFromOutside(): void {
    this.refresh();
  }

  handleKey(key: string): boolean {
    if (key === ' ' || key === 'Enter') {
      if (this.controller.snapshot.slip.length === 0) return false;
      this.guard(() => this.controller.place());
      return true;
    }
    if (key.toLowerCase() === 'c') {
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
