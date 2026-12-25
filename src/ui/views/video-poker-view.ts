import { chips, formatChips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type { VideoPokerController } from '../../games/video-poker/video-poker-controller';
import { HANDS, HAND_LABEL, PAYTABLE, type HandName } from '../../games/video-poker/config';
import { SUIT_GLYPH } from '../../core/cards/deck';
import { append, box, button, clear, div, el, on, setEnabled, text, toggleClass } from '../dom';
import { ChipRack } from '../components/chip-rack';
import { paintBanner, resultBanner, rtpBadge, statGrid } from '../components/scoreboard';
import type { View } from './view';

/**
 * Table « Le Comptoir Poker ».
 *
 * La carte cliquable est la carte *retenue* : l'état `held` vient du contrôleur, la vue ne garde
 * aucune copie. La paytable est dessinée à partir de `PAYTABLE`, donc si un réglage change, le
 * tableau affiché change avec lui — c'est le seul moyen pour un joueur de vérifier qu'il est bien
 * assis à une table 9/6.
 */

export class VideoPokerView implements View {
  readonly node: HTMLElement;

  private readonly rack: ChipRack;
  private readonly dealButton: HTMLButtonElement;
  private readonly banner: HTMLElement;
  private readonly handHost: HTMLElement;
  private readonly paytable: HTMLElement;
  private readonly coach: HTMLElement;
  private readonly measureNote = el('p', 'sheet__note');
  private readonly rtpBadgeNode: HTMLElement;
  private measureTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly keepLabel: HTMLElement;

  constructor(
    private readonly controller: VideoPokerController,
    private readonly session: CasinoSession,
    _events: EventBus<CasinoEvents>,
  ) {
    const descriptor = controller.descriptor;
    this.node = el('section', 'table', 'table--poker');
    this.node.dataset['game'] = descriptor.id;

    const head = div('table__head');
    const heading = el('h2', 'table__name');
    heading.textContent = descriptor.name;
    this.rtpBadgeNode = rtpBadge(descriptor.theoreticalRtp, descriptor.rtpNote);
    append(head, heading, text(descriptor.tagline, 'table__tagline'), this.rtpBadgeNode);

    /* --- paytable, en haut : c'est la règle de la table --- */
    this.paytable = div('paytable');
    this.renderPaytable();

    /* --- felt --- */
    const felt = div('felt', 'felt--poker');
    this.banner = resultBanner('info', 'Choisis ta mise, puis donne.');
    this.handHost = div('poker__hand');
    this.keepLabel = text('Cartes retenues : 0', 'poker__keep');
    append(felt, this.banner, this.handHost, this.keepLabel);

    /* --- console --- */
    this.rack = new ChipRack({
      limits: controller.limits,
      onPick: (amount) => {
        this.controller.setStake(amount);
        this.refresh();
      },
    });

    this.dealButton = button('Donner', 'btn--primary btn--deal');
    on(this.dealButton, 'click', () => this.guard(() => this.act()));

    const coachButton = button('Appliquer le coach', 'btn btn--ghost');
    on(coachButton, 'click', () => {
      this.controller.applyCoach();
      this.refresh();
    });

    const coachToggle = button('Coach : actif', 'btn btn--ghost');
    on(coachToggle, 'click', () => {
      const state = !this.controller.snapshot.coachOn;
      this.controller.setCoach(state);
      coachToggle.textContent = state ? 'Coach : actif' : 'Coach : masqué';
      this.refresh();
    });

    this.coach = div('coach');

    const console_ = div('console');
    append(
      console_,
      this.rack.node,
      box('console__controls', this.dealButton, coachButton, coachToggle),
    );

    const sheet = this.infoSheet();
    append(this.node, head, this.paytable, felt, console_, box('tables-side', this.coach, sheet));
    this.refresh();

    // La mesure du retour coûte environ une seconde : on la lance après le premier rendu, jamais
    // avant. La table s'affiche tout de suite, le chiffre arrive juste derrière.
    this.measureTimer = setTimeout(() => {
      this.measureTimer = undefined;
      this.controller.warmMeasurement();
      this.rtpBadgeNode.title = this.controller.descriptor.rtpNote;
      this.renderMeasurement();
    }, 0);
  }

  /** Donner, ou changer : le bouton unique suit la phase. */
  private act(): void {
    if (this.controller.playing) {
      this.controller.drawAndSettle();
      return;
    }
    this.controller.dealHand();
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

  private renderPaytable(): void {
    clear(this.paytable);
    const header = text('Paytable · Jacks or Better 9/6', 'paytable__title');
    const grid = div('paytable__grid');

    for (const name of HANDS) {
      if (name === 'none') continue;
      const line = div('paytable__line');
      const label = text(HAND_LABEL[name as HandName], 'paytable__label');
      const value = text(`${PAYTABLE[name]}×`, 'paytable__value');
      append(line, label, value);
      grid.appendChild(line);
    }

    append(this.paytable, header, grid);
  }

  private renderHand(): void {
    const snapshot = this.controller.snapshot;
    clear(this.handHost);

    if (snapshot.state.hand.length === 0) {
      for (let i = 0; i < 5; i += 1) {
        this.handHost.appendChild(div('poker__slot', 'poker__slot--empty'));
      }
      return;
    }

    snapshot.state.hand.forEach((card, index) => {
      const slot = button('', 'poker__slot');
      slot.dataset['index'] = String(index);
      const held = snapshot.state.held[index] === true;
      toggleClass(slot, 'is-held', held);

      const face = div(
        'poker__face',
        card.suit === 'heart' || card.suit === 'diamond' ? 'is-red' : 'is-black',
      );
      const corner = div('poker__corner');
      const glyph = text(SUIT_GLYPH[card.suit], 'poker__glyph');
      append(corner, text(card.rank, 'poker__rank'), glyph);
      const big = text(SUIT_GLYPH[card.suit], 'poker__big');
      append(face, corner, big);

      const flag = text(held ? 'GARDÉE' : 'cliquer pour garder', 'poker__flag');
      append(slot, face, flag);

      slot.setAttribute('aria-pressed', String(held));
      slot.setAttribute(
        'aria-label',
        `${card.rank}${card.suit === 'spade' ? ' de pique' : ''} — ${held ? 'retenue' : 'non retenue'}`,
      );

      on(slot, 'click', () => {
        if (!this.controller.playing) return;
        this.controller.toggleHold(index);
        this.refresh();
      });

      this.handHost.appendChild(slot);
    });
  }

  private infoSheet(): HTMLElement {
    const sheet = div('sheet');
    const title = el('h3', 'sheet__title');
    title.textContent = 'Chances distribuées (2 598 960 mains dénombrées)';

    const chances = this.controller.chances;
    const grid = statGrid(
      chances.frequencies
        .filter((entry) => entry.name !== 'none')
        .slice(0, 6)
        .map((entry) => ({
          label: HAND_LABEL[entry.name],
          value: `${(entry.count / chances.total) * 100 > 0.01 ? ((entry.count / chances.total) * 100).toFixed(2) : ((entry.count / chances.total) * 100).toFixed(4)} %`,
          hint: `1 main sur ${Math.round(chances.total / entry.count).toLocaleString('fr-FR')}`,
        })),
      'stats stats--poker',
    );

    append(sheet, title, grid, this.measureNote);
    this.renderMeasurement();
    return sheet;
  }

  /** Le texte chiffré de la fiche : dénombré, mesuré, et jamais présenté comme une promesse. */
  private renderMeasurement(): void {
    const chances = this.controller.chances;
    if (!this.controller.measured) {
      this.measureNote.textContent =
        `Sans jamais changer de carte, la table rend ${chances.rtpNoDraw} % (2 598 960 mains dénombrées). ` +
        'Mesure du retour avec le coach en cours…';
      return;
    }
    const measure = this.controller.measurement;
    this.measureNote.textContent =
      `Sans jamais changer de carte, la table rend ${chances.rtpNoDraw} %. ` +
      `Avec le coach de cette table, mesure ${measure.rtp} % sur ${measure.hands.toLocaleString('fr-FR')} mains ` +
      `(±${measure.standardError}). Une paytable 8/5 au lieu de 9/6 coûte environ 4 points : ` +
      'regarde le tableau avant de t’asseoir.';
  }

  private refresh(): void {
    const snapshot = this.controller.snapshot;
    const balance = this.session.balance;
    const phase = snapshot.state.phase;

    this.rack.sync(balance);
    this.rack.select(this.controller.nextStake);
    this.renderHand();

    const kept = snapshot.state.held.filter((value) => value).length;
    this.keepLabel.textContent =
      phase === 'drawing' ? `Cartes retenues : ${kept} · à changer : ${5 - kept}` : '';

    setEnabled(
      this.dealButton,
      balance >= Number(this.controller.limits.min) || phase === 'drawing',
    );
    this.dealButton.textContent =
      phase === 'drawing'
        ? `Changer · ${5 - kept} carte${5 - kept > 1 ? 's' : ''}`
        : `Donner · ${formatChips(this.controller.nextStake)}`;

    this.renderCoach(snapshot.advice?.sentence ?? null, snapshot.advice?.reason ?? null);
    this.renderBanner();

    const lines = this.paytable.querySelectorAll<HTMLElement>('.paytable__line');
    const result = snapshot.state.result;
    lines.forEach((line) => {
      const label = line.querySelector<HTMLElement>('.paytable__label')?.textContent ?? '';
      line.classList.toggle('is-won', result?.label === label && result.multiplier > 0);
    });
  }

  private renderCoach(sentence: string | null, reason: string | null): void {
    clear(this.coach);
    this.coach.appendChild(text('Coach', 'coach__title'));
    if (sentence === null || reason === null) {
      this.coach.appendChild(text('Il parle après la donne, au moment de choisir.', 'coach__idle'));
      return;
    }
    const badge = el('strong', 'coach__move');
    badge.textContent = reason;
    append(this.coach, badge, text(sentence, 'coach__sentence'));
  }

  private renderBanner(): void {
    const snapshot = this.controller.snapshot;
    const result = snapshot.state.result;
    if (result === null) {
      paintBanner(
        this.banner,
        snapshot.state.phase === 'drawing'
          ? 'Garde ce que tu veux, puis change.'
          : 'Choisis ta mise, puis donne.',
        [],
        'info',
      );
      return;
    }

    const stake = snapshot.stake;
    const payout = stake * result.multiplier;
    const net = Number(payout) - Number(stake);
    paintBanner(
      this.banner,
      result.label,
      [
        result.multiplier > 0
          ? `Retour ${result.multiplier}× · ${formatChips(payout)} jetons reçus`
          : `Aucune combinaison payante · ${formatChips(stake)} perdus`,
        result.multiplier > 0
          ? `Net du tour : +${formatChips(payout === stake ? stake : chips(net))}`
          : 'Le coach propose la retenue, la décision reste la tienne.',
      ],
      result.multiplier > 0 ? 'good' : 'bad',
    );
  }

  refreshFromOutside(): void {
    this.refresh();
  }

  handleKey(key: string): boolean {
    if (key === ' ' || key === 'Enter') {
      this.guard(() => this.act());
      return true;
    }
    const digit = Number.parseInt(key, 10);
    if (digit >= 1 && digit <= 5 && this.controller.playing) {
      this.controller.toggleHold(digit - 1);
      this.refresh();
      return true;
    }
    return false;
  }

  destroy(): void {
    if (this.measureTimer !== undefined) clearTimeout(this.measureTimer);
    this.controller.destroy();
  }
}
