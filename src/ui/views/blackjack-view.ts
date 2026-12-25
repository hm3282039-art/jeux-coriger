import { chips, formatChips, type Chips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import type {
  BlackjackController,
  EnabledActions,
} from '../../games/blackjack/blackjack-controller';
import { cardValue, readCard } from '../../games/blackjack/deck';
import type { BlackjackState } from '../../games/blackjack/engine';
import { handValue } from '../../games/blackjack/hand';
import type { Move } from '../../games/blackjack/strategy';
import { append, box, button, clear, div, el, on, setEnabled, text } from '../dom';
import { ChipRack, chipStack } from '../components/chip-rack';
import { CardRow } from '../components/card-row';
import { betSpot, paintBanner, resultBanner, rtpBadge, statGrid } from '../components/scoreboard';
import type { View } from './view';

/**
 * Table « Table Noire » (blackjack).
 *
 * Deux règles de propreté :
 *  - aucun calcul de main ici : les totaux viennent de `handValue`, l'unique source de la règle ;
 *  - le rendu est incrémental (`CardRow` n'ajoute que les cartes nouvelles), donc une donne en
 *    cours ne clignote pas à chaque clic.
 */

const ACTIONS: readonly { move: Move; label: string; key: keyof EnabledActions }[] = [
  { move: 'hit', label: 'Tirer', key: 'canHit' },
  { move: 'stand', label: 'Rester', key: 'canStand' },
  { move: 'double', label: 'Doubler', key: 'canDouble' },
  { move: 'split', label: 'Séparer', key: 'canSplit' },
];

const KEY_TO_MOVE: Record<string, Move> = {
  h: 'hit',
  t: 'hit',
  s: 'stand',
  d: 'double',
  p: 'split',
};

export class BlackjackView implements View {
  readonly node: HTMLElement;

  private readonly rack: ChipRack;
  private readonly dealButton: HTMLButtonElement;
  private readonly actionButtons = new Map<Move, HTMLButtonElement>();
  private readonly dealerRow: CardRow;
  private readonly dealerTotal: HTMLElement;
  private readonly handsHost: HTMLElement;
  private readonly handRows = new Map<number, CardRow>();
  private readonly banner: HTMLElement;
  private readonly coach: HTMLElement;
  private readonly count: HTMLElement;
  private readonly spot: HTMLElement;
  private readonly sheet: HTMLElement;

  constructor(
    private readonly controller: BlackjackController,
    private readonly session: CasinoSession,
    _events: EventBus<CasinoEvents>,
  ) {
    const descriptor = controller.descriptor;
    this.node = el('section', 'table', 'table--blackjack');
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

    /* --- feutre --- */
    const felt = div('felt');

    const dealerZone = div('felt__zone', 'felt__zone--dealer');
    const dealerLabel = div('zone__label');
    this.dealerTotal = el('span', 'zone__total');
    append(dealerLabel, text('Croupier', 'zone__name'), this.dealerTotal);
    this.dealerRow = new CardRow('cards cards--dealer');
    append(dealerZone, dealerLabel, this.dealerRow.node);

    this.banner = resultBanner('info', 'Pose ta mise, la table est à toi.');
    this.spot = div('felt__spot');
    const middle = div('felt__middle');
    append(middle, this.banner, this.spot);

    const playerZone = div('felt__zone', 'felt__zone--player');
    const playerLabel = div('zone__label');
    append(playerLabel, text('Ta main', 'zone__name'));
    this.handsHost = div('hands');
    append(playerZone, playerLabel, this.handsHost);

    append(felt, dealerZone, middle, playerZone);

    /* --- console --- */
    this.rack = new ChipRack({
      limits: controller.limits,
      onPick: (amount) => {
        this.controller.setStake(amount);
        this.refresh();
      },
    });

    this.dealButton = button('Donner', 'btn--primary btn--deal');
    on(this.dealButton, 'click', () => this.guard(() => this.controller.deal()));

    const actions = div('actions');
    for (const spec of ACTIONS) {
      const btn = button(spec.label, `btn btn--action btn--${spec.move}`);
      on(btn, 'click', () => this.guard(() => this.controller.play(spec.move)));
      this.actionButtons.set(spec.move, btn);
      actions.appendChild(btn);
    }

    const coachToggle = button('Coach : actif', 'btn btn--ghost');
    on(coachToggle, 'click', () => {
      coachToggle.textContent = this.controller.toggleCoach() ? 'Coach : actif' : 'Coach : masqué';
      this.refresh();
    });

    const console_ = div('console');
    append(
      console_,
      this.rack.node,
      box('console__controls', this.dealButton, actions, coachToggle),
    );

    /* --- colonne latérale --- */
    this.coach = div('coach');
    this.count = div('count');
    this.sheet = div('sheet');
    this.renderSheet();

    append(this.node, head, felt, console_, box('tables-side', this.coach, this.count, this.sheet));
    this.refresh();
  }

  /** Un coup refusé par le moteur s'affiche au lieu de casser l'écran. */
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
    const state = this.controller.view;
    const balance = this.session.balance;

    this.rack.sync(balance);
    this.rack.select(this.controller.nextStake);

    setEnabled(
      this.dealButton,
      state.phase === 'betting' && balance >= Number(this.controller.limits.min),
    );
    this.dealButton.textContent =
      state.phase === 'betting'
        ? `Donner · ${formatChips(this.controller.nextStake)}`
        : 'Main en cours';

    const legal = this.controller.actions;
    for (const spec of ACTIONS) {
      const btn = this.actionButtons.get(spec.move);
      if (btn === undefined) continue;
      const allowed = state.phase === 'player' && legal[spec.key];
      setEnabled(btn, allowed);
      btn.classList.toggle('is-quiet', state.phase === 'player' && !allowed);
    }

    this.renderDealer(state);
    this.renderHands(state);
    this.renderSpot(state.hands);
    this.renderBanner(state);
    this.renderCoach();
    this.renderCount();
  }

  private renderDealer(state: BlackjackState): void {
    const faceDown = state.holeRevealed || state.dealer.length < 2 ? 0 : 1;
    this.dealerRow.sync(state.dealer, faceDown);

    const up = readCard(state.dealer, 0);
    if (up === null) {
      this.dealerTotal.textContent = '';
      return;
    }
    this.dealerTotal.textContent = state.holeRevealed
      ? String(handValue(state.dealer).total)
      : `${cardValue(up.rank)} + ?`;
  }

  private renderHands(state: BlackjackState): void {
    const live = new Set<number>();

    state.hands.forEach((hand, index) => {
      live.add(index);

      let row = this.handRows.get(index);
      if (row === undefined) {
        row = new CardRow('cards');
        const wrapper = div('hand');
        const badge = el('span', 'hand__total');
        const stake = div('hand__stake');
        append(wrapper, row.node, badge, stake);
        this.handRows.set(index, row);
        this.handsHost.appendChild(wrapper);
      }
      row.sync(hand.cards, 0);

      const value = handValue(hand.cards);
      const wrapper = row.node.parentElement;
      const badge = wrapper?.querySelector('.hand__total');
      if (badge instanceof HTMLElement) {
        badge.textContent = String(value.total);
        badge.classList.toggle('is-bust', value.bust);
        badge.dataset['verdict'] = hand.verdict ?? '';
      }
      const stakeNode = wrapper?.querySelector('.hand__stake');
      if (stakeNode instanceof HTMLElement) {
        clear(stakeNode);
        append(
          stakeNode,
          chipStack(hand.stake, 's'),
          text(formatChips(hand.stake), 'hand__stake-value'),
        );
      }
      if (wrapper)
        wrapper.classList.toggle('is-active', index === state.active && state.phase === 'player');
    });

    for (const [index, row] of this.handRows) {
      if (live.has(index)) continue;
      row.clear();
      this.handRows.delete(index);
      this.handsHost.lastElementChild?.remove();
    }
  }

  private renderSpot(hands: BlackjackState['hands']): void {
    clear(this.spot);
    const total = hands.reduce<number>((sum, hand) => sum + Number(hand.stake), 0);
    if (total === 0) {
      this.spot.appendChild(text('zone de mise', 'betspot__empty'));
      return;
    }
    const stake = chips(total);
    this.spot.appendChild(betSpot(stake, chipStack(stake)));
  }

  private renderBanner(state: BlackjackState): void {
    const outcome = state.outcome;
    if (outcome !== null) {
      const tone = outcome.verdict === 1 ? 'good' : outcome.verdict === 0 ? 'info' : 'bad';
      paintBanner(this.banner, outcome.headline, outcome.details, tone);
      return;
    }
    if (state.phase === 'betting') {
      paintBanner(this.banner, 'Pose ta mise, la table est à toi.', [], 'info');
      return;
    }
    const inPlay = state.hands.reduce<number>((sum, hand) => sum + Number(hand.stake), 0);
    paintBanner(
      this.banner,
      'À toi de jouer',
      [`${formatChips(chips(inPlay))} jetons sur la table`],
      'gold',
    );
  }

  private renderCoach(): void {
    clear(this.coach);
    this.coach.appendChild(text('Coach', 'coach__title'));

    const tip = this.controller.tip;
    if (tip === null) {
      this.coach.appendChild(text('Il ne parle que quand c’est à toi de jouer.', 'coach__idle'));
      return;
    }
    const badge = el('strong', 'coach__move');
    badge.textContent = tip.label;
    append(this.coach, badge, text(tip.sentence, 'coach__sentence'));
  }

  private renderCount(): void {
    const count = this.controller.count;
    clear(this.count);
    append(
      this.count,
      text('Sabot', 'count__title'),
      statGrid(
        [
          { label: 'compte Hi-Lo', value: signed(count.running), hint: 'cartes restantes' },
          { label: 'vrai compte', value: signed(count.true), hint: 'par jeu restant' },
          {
            label: 'jeux restants',
            value: String(count.decksLeft),
            hint: `sur ${this.controller.rules.decks}`,
          },
        ],
        'stats stats--count',
      ),
    );
  }

  private renderSheet(): void {
    clear(this.sheet);
    const title = el('h3', 'sheet__title');
    title.textContent = 'Règles appliquées';

    const list = el('ul', 'rules');
    for (const line of RULES_LINES) {
      const item = el('li');
      item.textContent = line;
      list.appendChild(item);
    }

    const note = el('p', 'sheet__note');
    note.textContent = this.controller.descriptor.rtpNote;
    append(this.sheet, title, list, note);
  }

  refreshFromOutside(): void {
    this.refresh();
  }

  handleKey(key: string): boolean {
    const state = this.controller.view;
    if (state.phase === 'betting' && (key === ' ' || key === 'Enter')) {
      this.guard(() => this.controller.deal());
      return true;
    }
    if (state.phase === 'payout' && (key === ' ' || key === 'Enter')) {
      this.guard(() => this.controller.newRound());
      return true;
    }
    const move = KEY_TO_MOVE[key.toLowerCase()];
    if (move === undefined) return false;

    const legal = this.controller.actions;
    if (state.phase !== 'player' || !legal[KEY_OF[move]]) return false;

    this.guard(() => this.controller.play(move));
    return true;
  }

  get stake(): Chips {
    return this.controller.nextStake;
  }

  destroy(): void {
    // La main en cours se solde ici : changer d'écran n'annule pas une donne, et n'emporte pas la mise.
    this.controller.finish();
    for (const row of this.handRows.values()) row.clear();
    this.handRows.clear();
    clear(this.handsHost);
  }
}

const KEY_OF: Record<Move, keyof EnabledActions> = {
  hit: 'canHit',
  stand: 'canStand',
  double: 'canDouble',
  split: 'canSplit',
};

const RULES_LINES: readonly string[] = [
  'Six jeux dans le sabot, réassort sous 25 % de cartes restantes.',
  'Le croupier reste sur 17, y compris 17 soft.',
  'Blackjack naturel payé 3 : 2. Un 21 après séparation paie 1 : 1.',
  'Double sur deux cartes, et après séparation.',
  'Un as séparé ne reçoit qu’une seule carte.',
  'Séparation limitée à deux mains.',
  'Le croupier vérifie son blackjack avant toi.',
  'Pas d’assurance, pas d’abandon : des règles lisibles.',
];

function signed(value: number): string {
  return `${value > 0 ? '+' : ''}${value}`;
}
