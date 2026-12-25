import { formatChips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import { readAt } from '../../core/utils/guards';
import type { BettingController, BettingSnapshot } from '../../games/betting/betting-controller';
import {
  BOOK_MARGIN,
  LIGUE1_STANDINGS,
  RECENT_RESULTS,
  probabilitiesTotal,
  type Fixture,
  type Selection,
  type SelectionId,
} from '../../games/betting/fixtures';
import { parlayRtp, singleBetRtp } from '../../games/betting/engine';
import { append, box, button, clear, div, el, on, setEnabled, span, text } from '../dom';
import { ChipRack } from '../components/chip-rack';
import { teamCrest } from '../components/crest';
import { paintBanner, resultBanner, rtpBadge, statGrid } from '../components/scoreboard';
import type { View } from './view';

/**
 * Paris Ligue 1 — la page façon site de paris sportifs.
 *
 * Trois colonnes comme chez les bookmakers : les compétitions et le classement à gauche, les
 * matchs au centre (affiche vedette, bandeau de résultats, cotes 1-N-2), le coupon à droite.
 * Les blasons sont recréés en CSS aux couleurs des clubs (`components/crest`) : les logos
 * officiels sont protégés, les couleurs et les initiales donnent le même visage.
 *
 * La transparence reste la signature de la table : chaque cote affiche la probabilité réelle
 * annoncée derrière elle, et le coupon montre le retour avant validation.
 */

const SELECTION_CODE: Record<SelectionId, string> = {
  home: '1',
  draw: 'N',
  away: '2',
  over: '+',
  under: '−',
};

function timeOf(moment: string): string {
  return moment.split('·')[1]?.trim() ?? moment;
}

export class BettingView implements View {
  readonly node: HTMLElement;

  private readonly rack: ChipRack;
  private readonly banner: HTMLElement;
  private readonly board: HTMLElement;
  private readonly slipBody: HTMLElement;
  private readonly slipCount: HTMLElement;
  private readonly slipPotential: HTMLElement;
  private readonly placeButton: HTMLButtonElement;
  private readonly clearButton: HTMLButtonElement;
  private readonly fixtureById = new Map<string, Fixture>();
  private readonly positionByTeam = new Map<string, number>();

  private myTickets!: HTMLElement;
  private myStaked!: HTMLElement;
  private myReturned!: HTMLElement;
  private myNet!: HTMLElement;

  constructor(
    private readonly controller: BettingController,
    private readonly session: CasinoSession,
    _events: EventBus<CasinoEvents>,
  ) {
    const descriptor = controller.descriptor;
    this.node = el('section', 'table', 'table--betting');
    this.node.dataset['game'] = descriptor.id;

    for (const fixture of controller.snapshot.fixtures) this.fixtureById.set(fixture.id, fixture);
    LIGUE1_STANDINGS.forEach((row, index) => {
      this.positionByTeam.set(row.team.id, index + 1);
    });

    const head = div('table__head');
    const heading = el('h2', 'table__name');
    heading.textContent = descriptor.name;
    append(
      head,
      heading,
      text(descriptor.tagline, 'table__tagline'),
      rtpBadge(descriptor.theoreticalRtp, descriptor.rtpNote),
    );

    this.rack = new ChipRack({
      limits: controller.limits,
      onPick: (amount) => {
        this.controller.setStake(amount);
        this.refresh();
      },
    });

    this.placeButton = button('Parier', 'btn--primary ticketslip__place');
    on(this.placeButton, 'click', () => this.guard(() => this.controller.place()));

    this.clearButton = button('Vider', 'btn btn--ghost ticketslip__clear');
    on(this.clearButton, 'click', () => {
      this.controller.clearSlip();
      this.refresh();
    });

    this.banner = resultBanner(
      'info',
      'Journée 100 % simulée en jetons : clique une cote pour l’ajouter au coupon.',
    );
    this.board = div('sportsbook__main');
    append(this.board, this.banner);
    this.buildBoard();

    this.slipBody = div('ticketslip__body');
    this.slipCount = text('', 'ticketslip__count');
    this.slipPotential = text('Gain potentiel : —', 'ticketslip__potential');

    const coupon = this.buildCoupon();
    const right = div('sportsbook__right');
    append(right, coupon, this.infoSheet(), this.resultsWidget());

    const sportsbook = div('sportsbook');
    append(sportsbook, this.buildLeftAside(), this.board, right);

    const shell = div('sb-shell');
    append(shell, this.buildHero(), this.buildTicker(), sportsbook);

    append(this.node, head, shell);
    this.refresh();
  }

  /* ---------------------------------------------------------------- */
  /* Affiche vedette                                                   */
  /* ---------------------------------------------------------------- */

  private featuredFixture(): Fixture {
    const fixtures = this.controller.snapshot.fixtures;
    return fixtures.find((fixture) => fixture.featured === true) ?? readAt(fixtures, 0, 'affiche');
  }

  private buildHero(): HTMLElement {
    const fixture = this.featuredFixture();
    const hero = el('article', 'fixture', 'hero');
    hero.style.setProperty('--hero-a', fixture.homeTeam.primary);
    hero.style.setProperty('--hero-b', fixture.awayTeam.primary);

    const top = div('hero__top');
    append(
      top,
      text(`${fixture.competition} · journée simulée`, 'hero__competition'),
      text('Le Classique', 'hero__tag'),
      text(`${fixture.moment} · ${fixture.stadium}`, 'hero__when'),
    );

    const homeBlock = box(
      'hero__side',
      teamCrest(fixture.homeTeam, 'crest--lg'),
      text(fixture.homeTeam.short, 'hero__team'),
    );
    const center = box(
      'hero__vs',
      text('VS', 'hero__vs-label'),
      text(timeOf(fixture.moment), 'hero__vs-hour'),
    );
    const awayBlock = box(
      'hero__side',
      teamCrest(fixture.awayTeam, 'crest--lg'),
      text(fixture.awayTeam.short, 'hero__team'),
    );
    const faceoff = box('hero__faceoff', homeBlock, center, awayBlock);

    const odds = div('hero__odds');
    for (const selection of fixture.selections) {
      const odd = this.makeOddButton(fixture, selection, 'odd--hero');
      if (odd !== null) odds.appendChild(odd);
    }

    const footer = text(
      `Surcote ${this.controller.overroundFor(fixture.id)} % · probabilités annoncées ${probabilitiesTotal(fixture)} · résultat tiré dans ces probabilités`,
      'hero__margin',
    );

    append(hero, top, faceoff, odds, footer);
    return hero;
  }

  /* ---------------------------------------------------------------- */
  /* Bandeau de résultats défilant                                     */
  /* ---------------------------------------------------------------- */

  private buildTicker(): HTMLElement {
    const ticker = div('ticker');
    ticker.setAttribute('aria-label', 'Résultats simulés récents');

    const viewport = div('ticker__viewport');
    const track = div('ticker__track');
    for (const result of [...RECENT_RESULTS, ...RECENT_RESULTS]) {
      const item = span('ticker__item');
      append(
        item,
        text('Terminé', 'ticker__ft'),
        teamCrest(result.home, 'crest--sm'),
        text(
          `${result.home.short} ${result.homeGoals} — ${result.awayGoals} ${result.away.short}`,
          'ticker__score',
        ),
        teamCrest(result.away, 'crest--sm'),
      );
      track.appendChild(item);
    }
    viewport.appendChild(track);
    append(ticker, text('Résultats simulés', 'ticker__label'), viewport);
    return ticker;
  }

  /* ---------------------------------------------------------------- */
  /* Colonne de gauche : compétitions, classement, mes paris          */
  /* ---------------------------------------------------------------- */

  private buildLeftAside(): HTMLElement {
    const aside = el('aside', 'sportsbook__left');
    append(aside, this.competitionsWidget(), this.standingsWidget(), this.myBetsWidget());
    return aside;
  }

  private competitionsWidget(): HTMLElement {
    const widget = div('sb-widget');
    const title = el('h3', 'sb-widget__title');
    title.textContent = 'Compétitions';
    const list = el('ul', 'comp-list');

    const active = el('li', 'comp is-active');
    append(active, text('Ligue 1', 'comp__name'), text('9 matchs', 'comp__count'));
    list.appendChild(active);

    for (const name of ['Ligue 2', 'Coupe de France', 'Premier League']) {
      const item = el('li', 'comp is-off');
      append(item, text(name, 'comp__name'), text('bientôt', 'comp__count'));
      list.appendChild(item);
    }

    const note = text('Seule la Ligue 1 se joue ici, en jetons fictifs.', 'comp__note');
    append(widget, title, list, note);
    return widget;
  }

  private standingsWidget(): HTMLElement {
    const widget = div('sb-widget');
    const title = el('h3', 'sb-widget__title');
    title.textContent = 'Classement Ligue 1';
    const sub = text('Avant la journée simulée', 'sb-widget__sub');

    const rows = div('standings');
    LIGUE1_STANDINGS.slice(0, 8).forEach((row, index) => {
      const zone = index < 4 ? 'is-ucl' : index === 4 ? 'is-europa' : '';
      const line = div('standing');
      const form = span('standing__form');
      for (const mark of row.form) {
        const lower = mark.toLowerCase();
        form.appendChild(text(lower, `form-dot form-dot--${lower}`));
      }
      append(
        line,
        text(String(index + 1), `standing__pos ${zone}`),
        teamCrest(row.team, 'crest--sm'),
        text(row.team.short, 'standing__name'),
        form,
        text(`${row.points} pts`, 'standing__pts'),
      );
      rows.appendChild(line);
    });

    const legend = div('standings__legend');
    append(
      legend,
      box('legend-item', text('', 'legend__swatch is-ucl'), text('Ligue des champions', '')),
      box('legend-item', text('', 'legend__swatch is-europa'), text('Ligue Europa', '')),
    );

    append(widget, title, sub, rows, legend);
    return widget;
  }

  private myBetsWidget(): HTMLElement {
    const widget = div('sb-widget');
    const title = el('h3', 'sb-widget__title');
    title.textContent = 'Mes paris';

    this.myTickets = text('0', 'mybet__value');
    this.myStaked = text('0', 'mybet__value');
    this.myReturned = text('0', 'mybet__value');
    this.myNet = text('0', 'mybet__value mybet__net');

    const rows = div('mybets');
    const lines: readonly [string, HTMLElement][] = [
      ['Tickets validés', this.myTickets],
      ['Total misé', this.myStaked],
      ['Total gagné', this.myReturned],
      ['Bilan net', this.myNet],
    ];
    for (const [label, value] of lines) {
      const row = div('mybet-row');
      append(row, text(label, 'mybet__label'), value);
      rows.appendChild(row);
    }

    append(widget, title, rows);
    return widget;
  }

  /* ---------------------------------------------------------------- */
  /* Centre : les matchs                                               */
  /* ---------------------------------------------------------------- */

  private buildBoard(): void {
    const snapshot = this.controller.snapshot;
    const featured = this.featuredFixture();

    const head = div('sb__head');
    const title = el('h3', 'sb__title');
    title.textContent = 'Ligue 1 — tous les matchs';
    const cols = div('sb__cols');
    append(cols, text('1', ''), text('N', ''), text('2', ''));
    append(head, title, cols);
    this.board.appendChild(head);

    const byDay = new Map<string, Fixture[]>();
    for (const fixture of snapshot.fixtures) {
      if (fixture.id === featured.id) continue;
      const group = byDay.get(fixture.day) ?? [];
      group.push(fixture);
      byDay.set(fixture.day, group);
    }

    for (const [day, fixtures] of byDay) {
      const heading = el('h3', 'sb__day');
      append(
        heading,
        text(day, 'sb__day-name'),
        text(`${fixtures.length} match${fixtures.length > 1 ? 's' : ''}`, 'sb__day-count'),
      );
      this.board.appendChild(heading);
      for (const fixture of fixtures) this.board.appendChild(this.buildMatchRow(fixture));
    }
  }

  private buildMatchRow(fixture: Fixture): HTMLElement {
    const row = el('article', 'fixture', 'match');

    const when = div('match__when');
    append(
      when,
      text(timeOf(fixture.moment), 'match__time'),
      text(fixture.stadium, 'match__stadium'),
      text(`surcote ${this.controller.overroundFor(fixture.id)} %`, 'match__margin'),
    );

    const teams = div('match__teams');
    for (const team of [fixture.homeTeam, fixture.awayTeam]) {
      const line = div('match__team');
      const position = this.positionByTeam.get(team.id);
      append(
        line,
        teamCrest(team, 'crest--sm'),
        text(team.short, 'match__name'),
        text(position === undefined ? '' : `${position}e`, 'match__pos'),
      );
      teams.appendChild(line);
    }

    const odds = div('match__odds');
    for (const selection of fixture.selections) {
      const odd = this.makeOddButton(fixture, selection);
      if (odd !== null) odds.appendChild(odd);
    }

    append(row, when, teams, odds);
    return row;
  }

  /** Un bouton de cote façon site de paris : le code (1/N/2), la cote, la probabilité réelle. */
  private makeOddButton(
    fixture: Fixture,
    selection: Selection,
    extraClass?: string,
  ): HTMLButtonElement | null {
    const price = this.controller.price(fixture.id, selection.id);
    if (price === null) return null;

    const row = button('', 'odd');
    if (extraClass !== undefined) row.classList.add(extraClass);
    row.dataset['fixture'] = fixture.id;
    row.dataset['selection'] = selection.id;
    row.setAttribute(
      'aria-label',
      `${selection.label} — cote ${price.odds.toFixed(2)}, probabilité réelle ${price.trueProbability} %`,
    );

    const main = span('odd__main');
    append(
      main,
      text(price.odds.toFixed(2), 'odd__value'),
      text(`${price.trueProbability} % réel`, 'odd__true'),
    );
    append(row, text(SELECTION_CODE[selection.id], 'odd__code'), main);

    on(row, 'click', () => {
      this.guard(() => this.controller.toggle(fixture.id, selection.id));
    });
    return row;
  }

  /* ---------------------------------------------------------------- */
  /* Colonne de droite : coupon, explication, derniers résultats      */
  /* ---------------------------------------------------------------- */

  private buildCoupon(): HTMLElement {
    const coupon = el('aside', 'ticketslip');
    const header = div('ticketslip__head');
    const title = el('h3', 'ticketslip__title');
    title.textContent = 'Mon coupon';
    append(header, title, this.slipCount);

    const stakeLabel = text('Mise (jetons)', 'ticketslip__stake-label');
    const controls = box('ticketslip__controls', this.placeButton, this.clearButton);

    append(coupon, header, this.slipBody, this.slipPotential, stakeLabel, this.rack.node, controls);
    return coupon;
  }

  /** Le coupon : jambes, cote combinée, probabilités, retour attendu. */
  private renderSlip(): void {
    const snapshot = this.controller.snapshot;
    clear(this.slipBody);

    const legs = snapshot.quote.legs.length;
    this.slipCount.textContent =
      legs === 0
        ? ''
        : `${legs} sélection${legs > 1 ? 's' : ''} · cote ${snapshot.quote.combinedOdds.toFixed(2)}`;

    if (legs === 0) {
      this.slipBody.appendChild(
        text('Aucune sélection. Clique une cote 1, N ou 2 sur un match.', 'ticketslip__empty'),
      );
      this.slipPotential.textContent = 'Gain potentiel : —';
      return;
    }

    const list = el('ul', 'ticketslip__legs');
    snapshot.quote.legs.forEach((leg) => {
      const fixture = this.fixtureById.get(leg.fixtureId);
      const item = el('li', 'ticketslip__leg');

      const texts = span('ticketslip__leg-texts');
      append(
        texts,
        text(
          fixture === undefined
            ? leg.label
            : `${fixture.homeTeam.short} — ${fixture.awayTeam.short}`,
          'ticketslip__leg-match',
        ),
        text(leg.label, 'ticketslip__leg-pick'),
      );

      const remove = button('×', 'ticketslip__remove');
      remove.setAttribute('aria-label', `Retirer ${leg.label} du coupon`);
      on(remove, 'click', () => {
        this.controller.toggle(leg.fixtureId, leg.selectionId);
        this.refresh();
      });

      append(
        item,
        texts,
        text(`${leg.odds.toFixed(2)}`, 'ticketslip__leg-odds'),
        text(`${leg.trueProbability} % réel`, 'ticketslip__leg-true'),
        remove,
      );
      list.appendChild(item);
    });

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

    append(this.slipBody, list, summary, warning);
    this.slipPotential.textContent = `Gain potentiel : ${formatChips(
      Math.floor(Number(snapshot.stake) * snapshot.quote.combinedOdds),
    )} jetons`;
  }

  private infoSheet(): HTMLElement {
    const sheet = div('sheet sb-widget');
    const title = el('h3', 'sheet__title');
    title.textContent = 'Comment une cote est fabriquée';

    const featured = this.featuredFixture();
    const price = this.controller.price(featured.id, 'home');
    const lines =
      price === null
        ? [
            `Résultat : 1 / 1,08 = ${singleBetRtp()} % de retour, sur chaque jambe, sur chaque match.`,
          ]
        : [
            `Le bookmaker part d’une probabilité, ici annoncée : ${price.trueProbability} % pour ${featured.homeTeam.short} dans le Classique.`,
            `Il la déforme de sa marge : ${price.trueProbability} % × 1,08 = ${price.implied} % de probabilité implicite.`,
            `Il affiche l’inverse : 1 / ${(price.implied / 100).toFixed(3)} = ${price.odds.toFixed(2)}. Si ça passe, tu touches ${price.odds.toFixed(2)} fois ta mise.`,
            `Résultat : 1 / 1,08 = ${singleBetRtp()} % de retour, sur chaque jambe, sur chaque match.`,
            'Un combiné multiplie les cotes ET les marges : deux jambes, 85,7 % ; trois, 79,4 %.',
          ];

    const list = el('ol', 'how');
    for (const line of lines) {
      const item = el('li');
      item.textContent = line;
      list.appendChild(item);
    }

    const note = el('p', 'sheet__note');
    note.textContent =
      'Les clubs sont réels, leurs blasons sont recréés aux couleurs des clubs : les logos ' +
      'officiels sont protégés et ne sont pas reproduits. Les matchs et les résultats, eux, sont ' +
      'simulés dans les probabilités annoncées — personne n’a d’information.';

    append(sheet, title, list, note);
    return sheet;
  }

  private resultsWidget(): HTMLElement {
    const widget = div('sb-widget');
    const title = el('h3', 'sb-widget__title');
    title.textContent = 'Derniers résultats';
    const sub = text('Semaine dernière · simulés', 'sb-widget__sub');

    const list = div('results');
    for (const result of RECENT_RESULTS) {
      const row = div('result-row');
      append(
        row,
        teamCrest(result.home, 'crest--sm'),
        text(result.home.short, 'result-row__name'),
        text(`${result.homeGoals} — ${result.awayGoals}`, 'result-row__score'),
        text(result.away.short, 'result-row__name result-row__name--away'),
        teamCrest(result.away, 'crest--sm'),
      );
      list.appendChild(row);
    }

    append(widget, title, sub, list);
    return widget;
  }

  /* ---------------------------------------------------------------- */
  /* Rafraîchissement                                                  */
  /* ---------------------------------------------------------------- */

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
    for (const row of this.node.querySelectorAll<HTMLButtonElement>('.odd')) {
      const key = `${row.dataset['fixture']}:${row.dataset['selection']}`;
      const isSelected = selected.has(key);
      row.classList.toggle('is-selected', isSelected);
      row.setAttribute('aria-pressed', String(isSelected));
    }

    setEnabled(
      this.placeButton,
      snapshot.slip.length > 0 && balance >= Number(this.controller.limits.min),
    );
    setEnabled(this.clearButton, snapshot.slip.length > 0);
    this.placeButton.textContent =
      snapshot.slip.length === 0
        ? 'Parier'
        : `Parier · ${formatChips(this.controller.nextStake)} jetons`;

    this.renderSlip();
    this.renderMyBets(snapshot);
    this.renderResult();
  }

  private renderMyBets(snapshot: BettingSnapshot): void {
    this.myTickets.textContent = String(snapshot.tickets);
    this.myStaked.textContent = formatChips(snapshot.staked);
    this.myReturned.textContent = formatChips(snapshot.returned);
    const net = Number(snapshot.returned) - Number(snapshot.staked);
    this.myNet.textContent = `${net > 0 ? '+' : ''}${formatChips(net)}`;
    this.myNet.classList.toggle('is-good', net > 0);
    this.myNet.classList.toggle('is-bad', net < 0);
  }

  private renderResult(): void {
    const last = this.controller.snapshot.last;
    if (last === null) return;

    const details = last.legs.map((outcome) => {
      const fixture = this.fixtureById.get(outcome.leg.fixtureId);
      const match =
        fixture === undefined
          ? outcome.winner.label
          : `${fixture.homeTeam.short} — ${fixture.awayTeam.short}`;
      return `${match} · ${outcome.winner.label} ${outcome.won ? 'pris' : 'manqué'}`;
    });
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
