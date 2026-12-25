import { BRAND, ECONOMY } from '../../config';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import { formatChips } from '../../core/money/chips';
import type { GameCatalog, GameEntry, GameKind } from '../../games/catalog';
import { FAMILY_LABELS, type GameFamily } from '../../games/game-contract';
import { append, box, button, div, el, on, text } from '../dom';
import { rtpBadge, statGrid } from '../components/scoreboard';
import type { View } from './view';

/**
 * Hall d'entrée.
 *
 * Généré depuis le catalogue : ajouter une table au catalogue suffit à la faire apparaître ici,
 * avec son nom, ses limites et son RTP.
 */
export class LobbyView implements View {
  readonly node: HTMLElement;

  private readonly bonusButton: HTMLButtonElement;
  private readonly bonusNote: HTMLElement;
  private readonly statsHost: HTMLElement;
  private readonly tick: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly catalog: GameCatalog,
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
    private readonly navigate: (kind: GameKind) => void,
  ) {
    this.node = el('section', 'lobby');

    /* --- fronton --- */
    const hero = div('hero');
    const title = el('h1', 'hero__title');
    title.textContent = BRAND.name;
    const rule = div('hero__rule');
    const tagline = text(BRAND.tagline, 'hero__tagline');
    const badges = div('hero__badges');
    for (const claim of ['Aucun argent réel', 'Aucun achat', 'Aucune inscription']) {
      badges.appendChild(box('pill pill--gold', text(claim)));
    }
    append(hero, title, rule, tagline, badges);

    /* --- tables, regroupées par famille --- */
    const tables = div('tables');
    for (const family of FAMILY_ORDER) {
      const entries = this.catalog.byFamily().get(family);
      if (entries === undefined || entries.length === 0) continue;
      tables.appendChild(this.familySection(family, entries));
    }

    /* --- coffre & stats --- */
    const vault = div('vault');
    const vaultTitle = el('h2', 'section__title');
    vaultTitle.textContent = 'Ton coffre';

    this.bonusButton = button('Bonus quotidien', 'btn btn--ghost');
    on(this.bonusButton, 'click', () => this.claimBonus());
    this.bonusNote = text('', 'vault__note');

    const bailout = button('Renflouer la cagnotte', 'btn btn--ghost');
    on(bailout, 'click', () => {
      const granted = session.bailout();
      this.events.emit('ui:toast', {
        message: `Cagnotte renflouée : +${formatChips(granted)} jetons.`,
        tone: 'info',
      });
      this.refresh();
    });

    const actions = div('vault__actions');
    append(actions, this.bonusButton, bailout, this.bonusNote);

    this.statsHost = div('vault__stats');
    append(vault, vaultTitle, this.statsHost, actions);

    /* --- avertissement --- */
    const notice = el('aside', 'notice');
    const noticeTitle = el('h3', 'notice__title');
    noticeTitle.textContent = 'Ce jeu n’est pas un jeu d’argent';
    const list = el('ul', 'notice__list');
    for (const line of NOTICE_LINES) {
      const item = el('li');
      item.textContent = line;
      list.appendChild(item);
    }
    append(notice, noticeTitle, list);

    append(this.node, hero, tables, vault, notice);
    this.refresh();

    this.tick = setInterval(() => this.refreshBonus(), 30_000);
  }

  private familySection(family: GameFamily, entries: readonly GameEntry[]): HTMLElement {
    const section = div('family');
    const title = el('h2', 'section__title');
    title.textContent = FAMILY_LABELS[family];
    const grid = div('cards');

    for (const entry of entries) {
      const card = el('article', 'card-game');
      const glyph = el('span', 'card-game__glyph');
      glyph.textContent = entry.descriptor.glyph;
      const name = el('h3', 'card-game__name');
      name.textContent = entry.descriptor.name;
      const tagline = text(entry.descriptor.tagline, 'card-game__tagline');

      const meta = div('card-game__meta');
      append(
        meta,
        rtpBadge(entry.descriptor.theoreticalRtp, entry.descriptor.rtpNote),
        box('badge', text(`mise dès ${entry.descriptor.limits.min}`)),
      );

      // Le joueur lit les règles avant de s'asseoir, pas après avoir perdu sa mise.
      const how = el('details', 'card-game__how');
      const summary = el('summary', 'card-game__how-title');
      summary.textContent = 'Comment on joue';
      const list = el('ul', 'card-game__how-list');
      for (const line of entry.descriptor.howToPlay) {
        const item = el('li');
        item.textContent = line;
        list.appendChild(item);
      }
      append(how, summary, list);

      const seat = button('S’asseoir', 'btn btn--primary card-game__cta');
      seat.dataset['kind'] = entry.kind;
      seat.setAttribute('aria-label', `S’asseoir · ${entry.descriptor.name}`);
      on(seat, 'click', () => this.navigate(entry.kind));
      append(card, glyph, name, tagline, meta, how, seat);
      grid.appendChild(card);
    }

    return append(section, title, grid) as HTMLElement;
  }

  private claimBonus(): void {
    const status = this.session.dailyBonusStatus();
    if (status.kind !== 'ready') return;
    const granted = this.session.claimDailyBonus();
    this.events.emit('ui:toast', {
      message: `Bonus quotidien : +${formatChips(granted)} jetons.`,
      tone: 'gold',
    });
    this.events.emit('ui:sound', 'level');
    this.refresh();
  }

  private refresh(): void {
    const stats = this.session.statistics;
    const level = this.session.level;

    clearStats(this.statsHost);
    this.statsHost.appendChild(
      statGrid([
        { label: 'cagnotte', value: formatChips(this.session.balance), hint: BRAND.currencyShort },
        { label: 'niveau', value: String(level.level), hint: level.title },
        { label: 'tours joués', value: String(stats.rounds) },
        {
          label: 'tours gagnés',
          value: `${stats.wins}`,
          hint: `${stats.rounds === 0 ? 0 : Math.round((stats.wins / stats.rounds) * 100)} %`,
        },
        { label: 'RTP observé', value: `${stats.rtp} %`, hint: 'gains ÷ mises' },
        { label: 'plus gros tour', value: `+${formatChips(stats.biggestWin)}` },
        { label: 'jetons misés', value: formatChips(stats.wagered) },
        { label: 'renflouages', value: String(this.refills) },
      ]),
    );

    this.refreshBonus();
  }

  private get refills(): number {
    return this.session.refillCount;
  }

  private refreshBonus(): void {
    const status = this.session.dailyBonusStatus();
    if (status.kind === 'ready') {
      this.bonusButton.disabled = false;
      this.bonusNote.textContent = `Disponible : ${ECONOMY.dailyBonus} jetons.`;
      return;
    }
    const minutes = Math.max(0, Math.ceil((status.nextAt - Date.now()) / 60_000));
    this.bonusButton.disabled = true;
    this.bonusNote.textContent = `Prochain bonus dans ${formatWait(minutes)}.`;
  }

  destroy(): void {
    if (this.tick !== undefined) clearInterval(this.tick);
  }
}

function clearStats(host: HTMLElement): void {
  host.replaceChildren();
}

function formatWait(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${String(minutes % 60).padStart(2, '0')}`;
}

/** Ordre d'affichage des familles dans le hall. */
const FAMILY_ORDER: readonly GameFamily[] = ['tables', 'mini', 'paris'];

const NOTICE_LINES: readonly string[] = [
  'Les jetons sont fictifs : ils ne s’achètent pas, ne se vendent pas, ne se transfèrent pas.',
  'Rien n’est lié à un compte bancaire, et aucune récompense réelle n’est en jeu.',
  'Le RTP de chaque table est affiché et calculé : sur la durée, la maison fictive gagne.',
  'Le but est d’apprendre les règles et de regarder des chiffres, pas de parier.',
  'Si jouer cesse d’être un jeu, des aides existent (Joueurs Info Service, 09 74 75 13 13).',
];
