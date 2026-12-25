import { formatChips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { CrashController } from '../../games/crash/crash-controller';
import { TARGETS, flightDuration, survivalAt, targetTable } from '../../games/crash/config';
import { martingaleRisk } from '../../games/crash/engine';
import { append, box, button, clear, div, el, on, setEnabled, text } from '../dom';
import { ChipRack } from '../components/chip-rack';
import { paintBanner, resultBanner, rtpBadge, statGrid } from '../components/scoreboard';
import type { View } from './view';

/**
 * Table « L’Aviateur ».
 *
 * La vue ne pilote pas le vol : elle lit `snapshot.shown` à chaque frame. Le contrôleur tient
 * l'animation, donc quitter l'écran n'arrête pas un tour sans régler la mise (`destroy` annule et
 * rembourse).
 *
 * Le panneau latéral est le vrai sujet de cette table : la loi de chute et le coût de la martingale
 * sont écrits dessus, en chiffres, avant que quiconche puisse croire à une technique.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

export class CrashView implements View {
  readonly node: HTMLElement;

  private readonly rack: ChipRack;
  private readonly banner: HTMLElement;
  private readonly curve: SVGPolylineElement;
  private readonly chart: SVGElement;
  private readonly readout: HTMLElement;
  private readonly launchButton: HTMLButtonElement;
  private readonly cashButton: HTMLButtonElement;
  private readonly targets: HTMLElement;
  private readonly autoToggle: HTMLButtonElement;
  private readonly history: HTMLElement;

  constructor(
    private readonly controller: CrashController,
    private readonly session: CasinoSession,
    _events: EventBus<CasinoEvents>,
  ) {
    const descriptor = controller.descriptor;
    this.node = el('section', 'table', 'table--crash');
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

    this.banner = resultBanner('info', 'Choisis un palier, mise, décolle.');
    this.readout = el('strong', 'crash__value');
    this.readout.textContent = '1,00×';
    const chart = this.buildCurve();
    this.curve = chart.polyline;
    this.chart = chart.svg;
    this.history = div('crash__history');

    const sky = div('felt', 'felt--crash');
    append(
      sky,
      this.banner,
      box('crash__stage', this.chart, box('crash__readout', this.readout, text('', 'crash__hint'))),
      this.history,
    );

    this.rack = new ChipRack({
      limits: controller.limits,
      onPick: (amount) => {
        this.controller.setStake(amount);
        this.refresh();
      },
    });

    this.targets = div('targets');
    this.buildTargets();

    this.autoToggle = button('Retrait auto : désactivé', 'btn btn--ghost');
    on(this.autoToggle, 'click', () => {
      const next = !this.controller.snapshot.autoCash;
      this.controller.setAutoCash(next);
      this.autoToggle.textContent = next ? 'Retrait auto : activé' : 'Retrait auto : désactivé';
      this.refresh();
    });

    this.launchButton = button('Décoller', 'btn--primary');
    on(this.launchButton, 'click', () => this.guard(() => this.controller.launch()));

    this.cashButton = button('Encaisser', 'btn btn--cash');
    on(this.cashButton, 'click', () => this.guard(() => this.controller.cashOut()));

    const console_ = div('console');
    append(
      console_,
      this.rack.node,
      box(
        'console__controls',
        this.targets,
        box('crash__actions', this.launchButton, this.cashButton, this.autoToggle),
      ),
    );

    const sheet = this.infoSheet();
    append(this.node, head, sky, console_, box('tables-side', sheet));
    this.refresh();
  }

  /* --- courbe --- */

  private buildCurve(): { svg: SVGElement; polyline: SVGPolylineElement } {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.classList.add('crash__chart');

    const grid = document.createElementNS(SVG_NS, 'path');
    grid.setAttribute('d', 'M0 100 L100 100 M0 66 L100 66 M0 33 L100 33');
    grid.classList.add('crash__grid');

    const polyline = document.createElementNS(SVG_NS, 'polyline');
    polyline.classList.add('crash__line');
    polyline.setAttribute('points', '0,100');

    svg.appendChild(grid);
    svg.appendChild(polyline);
    return { svg, polyline };
  }

  private drawCurve(): void {
    const snapshot = this.controller.snapshot;
    const crash = snapshot.round?.crashPoint ?? Math.max(snapshot.shown, 1);
    const ceiling = Math.max(crash, 2);
    const points: string[] = [];
    const steps = 24;

    for (let i = 0; i <= steps; i += 1) {
      const x = (i / steps) * 100;
      const progress = Math.max(0, Math.min(1, (snapshot.shown - 1) / (ceiling - 1))) * (i / steps);
      const value = 1 + progress * (ceiling - 1);
      const y = 100 - ((value - 1) / (ceiling - 1)) * 92;
      points.push(`${x.toFixed(1)},${Math.max(2, y).toFixed(1)}`);
    }

    this.curve.setAttribute('points', points.join(' '));
    this.curve.classList.toggle(
      'is-crashed',
      snapshot.phase === 'landed' && snapshot.lastResult?.won !== true,
    );
  }

  /* --- paliers --- */

  private buildTargets(): void {
    for (const target of TARGETS) {
      const item = button(`${target.toFixed(2)}×`, 'target');
      item.dataset['target'] = String(target);
      item.setAttribute(
        'aria-label',
        `Retirer à ${target} : une fois sur ${(1 / survivalAt(target)).toFixed(1)}`,
      );
      on(item, 'click', () => {
        this.controller.setTarget(target);
        this.refresh();
      });
      this.targets.appendChild(item);
    }
  }

  private infoSheet(): HTMLElement {
    const sheet = div('sheet');
    const title = el('h3', 'sheet__title');
    title.textContent = 'La loi de chute, écrite';

    const grid = statGrid(
      targetTable()
        .filter((row) => row.x <= 25)
        .map((row) => ({
          label: `${row.x}×`,
          value: `${row.chance} %`,
          hint: `retour ${row.expectation} %`,
        })),
      'stats stats--crash',
    );

    const note = el('p', 'sheet__note');
    const risk = martingaleRisk(2, 8);
    note.textContent =
      `Le produit « palier × probabilité » vaut 99 % à chaque ligne : aucun palier n'est meilleur qu'un autre. ` +
      `Doubler après chaque perte jusqu'à huit fois expose ${risk.totalStaked} mises pour un gain d'une seule, ` +
      `et rate ${risk.chanceOfTenLossesInARow} % du temps.`;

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

    for (const item of this.targets.querySelectorAll<HTMLButtonElement>('.target')) {
      const value = Number(item.dataset['target']);
      item.classList.toggle('is-selected', Math.abs(value - snapshot.target) < 0.001);
      item.dataset['chance'] = `${Math.round(survivalAt(value) * 1000) / 10} %`;
      setEnabled(item, snapshot.phase !== 'flying');
    }

    setEnabled(
      this.launchButton,
      snapshot.phase !== 'flying' && balance >= Number(this.controller.limits.min),
    );
    this.launchButton.textContent =
      snapshot.phase === 'flying'
        ? 'En vol…'
        : `Décoller · ${formatChips(this.controller.nextStake)}`;
    setEnabled(this.cashButton, snapshot.phase === 'flying');
    this.cashButton.textContent = `Encaisser ${snapshot.shown.toFixed(2)}×`;

    this.readout.textContent = `${snapshot.shown.toFixed(2)}×`;
    this.readout.dataset['phase'] = snapshot.phase;
    this.drawCurve();
    this.renderHistory(snapshot.history);
    this.renderBanner(snapshot.phase);

    // Le hint indique le palier visé et sa chance : le joueur lit le calcul avant de cliquer.
    const hint = this.node.querySelector<HTMLElement>('.crash__hint');
    if (hint !== null) {
      hint.textContent = snapshot.autoCash
        ? `Auto à ${snapshot.target.toFixed(2)}× · ${this.controller.targetChance} % de chances · durée attendue ${Math.round(flightDuration(snapshot.target))} ms`
        : `Manuel · palier conseillé ${snapshot.target.toFixed(2)}× · ${this.controller.targetChance} %`;
    }
  }

  private renderHistory(history: readonly number[]): void {
    clear(this.history);
    if (history.length === 0) {
      this.history.appendChild(text('Aucun vol enregistré', 'crash__history-empty'));
      return;
    }
    for (const point of history) {
      const chip = div('crash__chip', point <= 1.5 ? 'is-low' : point >= 4 ? 'is-high' : '');
      chip.textContent = `${point.toFixed(2)}×`;
      this.history.appendChild(chip);
    }
  }

  private renderBanner(phase: string): void {
    const snapshot = this.controller.snapshot;
    const last = snapshot.lastResult;

    if (phase === 'flying') {
      paintBanner(
        this.banner,
        'En vol',
        [
          `Chute déjà tirée par le moteur. Attendre ne change rien.`,
          `La courbe s’arrête quand elle atteint ce chiffre.`,
        ],
        'gold',
      );
      return;
    }
    if (last === null) {
      paintBanner(this.banner, 'Choisis un palier, mise, décolle.', [], 'info');
      return;
    }
    paintBanner(
      this.banner,
      last.won
        ? `Retiré à ${last.multiplier.toFixed(2)}×`
        : `Coupé à ${last.crashPoint.toFixed(2)}×`,
      [
        last.won
          ? `Reçu : ${formatChips(last.payout)} jetons`
          : `L’avion est parti à ${last.crashPoint.toFixed(2)}×.`,
        `Probabilité d’un tel palier : ${Math.round(survivalAt(last.crashPoint) * 1000) / 10} %.`,
      ],
      last.won ? 'good' : 'bad',
    );
  }

  refreshFromOutside(): void {
    this.refresh();
  }

  handleKey(key: string): boolean {
    if (key === ' ' || key === 'Enter') {
      if (this.controller.snapshot.phase === 'flying') this.guard(() => this.controller.cashOut());
      else this.guard(() => this.controller.launch());
      return true;
    }
    return false;
  }

  destroy(): void {
    this.controller.destroy();
  }
}
