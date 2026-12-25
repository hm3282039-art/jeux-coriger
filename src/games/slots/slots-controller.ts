import { chips, type Chips } from '../../core/money/chips';
import type { CasinoSession } from '../../core/session/casino-session';
import type { EventBus } from '../../core/events/event-bus';
import type { CasinoEvents } from '../../core/events/casino-events';
import { defaultStake, snapStake, type BetLimits, type GameDescriptor } from '../game-contract';
import { SLOT_SYMBOLS, SLOTS, type SymbolId } from './config';
import { drawPositions, resolveSpin, type SlotSpinResult } from './engine';
import { computeOdds, type SlotOdds } from './odds';

/** Seuil à partir duquel on joue le son « gros gain » et la toast dorée. */
const BIG_WIN_MULTIPLIER = 25;

/**
 * Contrôleur de la machine à sous : seul trait d'union entre le moteur (pur), la session
 * (argent + stats) et la vue (animation).
 *
 * Choix de conception assumé : **le gain est réglé avant l'animation**. Les rouleaux qui tournent
 * sont du théâtre ; le résultat est déjà comptable quand la première position s'affiche. Aucun
 * jeton ne reste donc en suspens si l'onglet est fermé en plein tour.
 */
export class SlotsController {
  private readonly odds: SlotOdds = computeOdds();
  private last: SlotSpinResult | null = null;
  private spins = 0;
  private stake: Chips;

  constructor(
    private readonly session: CasinoSession,
    private readonly events: EventBus<CasinoEvents>,
  ) {
    this.stake = defaultStake(this.limits, session.balance);
  }

  readonly descriptor: GameDescriptor = {
    id: SLOTS.id,
    name: SLOTS.name,
    tagline: SLOTS.tagline,
    limits: { min: SLOTS.minBet, max: SLOTS.maxBet, steps: SLOTS.betSteps },
    theoreticalRtp: this.odds.rtp,
    rtpBasis: 'exact',
    rtpNote: `Calculé sur les ${SLOT_SYMBOL_ORDER_COUNT} combinaisons des trois bandes.`,
    glyph: '◆◆◆',
    family: 'mini',
    howToPlay: [
      'Choisis une mise, lance les trois rouleaux, la ligne centrale décide seule.',
      'Le gain dépend du nombre de symboles identiques et de leur nature : trois sept valent 20 fois la mise.',
      'Deux symboles sur trois rapportent peu (1,5 fois) : de quoi rendre les tours agréables sans gonfler le retour.',
      'Le RTP de 95,87 % est dénombré sur les 216 combinaisons possibles, pas estimé : ce que tu lis est ce que la table paie.',
    ],
  };

  get limits(): BetLimits {
    return { min: SLOTS.minBet, max: SLOTS.maxBet, steps: SLOTS.betSteps };
  }

  /** Chances affichées sur l'écran « Info » de la table. */
  get chances(): SlotOdds {
    return this.odds;
  }

  get snapshot(): { stake: Chips; last: SlotSpinResult | null; spins: number } {
    return { stake: this.stake, last: this.last, spins: this.spins };
  }

  /** Mise du prochain tour, alignée sur un palier de table et plafonnée par le solde. */
  setStake(amount: Chips): Chips {
    this.stake = snapStake(this.limits, amount, this.session.balance);
    this.events.emit('ui:sound', 'chip');
    return this.stake;
  }

  get nextStake(): Chips {
    return this.stake;
  }

  /** Un tour complet : tirage, paiement, journalisation. La vue n'a plus qu'à animer. */
  spin(): SlotSpinResult {
    const stake = chips(Math.min(Number(this.stake), Number(this.session.balance)));
    const ticket = this.session.openRound(SLOTS.id, stake, `Mise · ${SLOTS.name}`);
    const result = resolveSpin(drawPositions(this.session.randomness), stake);

    this.session.closeRound(
      ticket,
      result.payout,
      labelFor(result.win.symbol, result.win.multiplier),
    );
    this.last = result;
    this.spins += 1;

    this.events.emit('ui:sound', 'spin');
    if (result.outcome.verdict === 1) {
      const big = result.win.kind === 'triple' && result.win.multiplier >= BIG_WIN_MULTIPLIER;
      this.events.emit('ui:sound', big ? 'big-win' : 'win');
      this.events.emit('ui:toast', {
        message: big
          ? `Gros gain · ${result.win.headline}`
          : `${result.win.headline} · +${Number(result.payout) - Number(stake)}`,
        tone: big ? 'gold' : 'good',
      });
    }

    return result;
  }

  /** Symboles de la table de gains (vue « Info »). */
  symbols(): readonly SymbolId[] {
    return Object.keys(SLOT_SYMBOLS) as SymbolId[];
  }
}

/** 6 symboles sur 3 rouleaux : 216 combinaisons, dénombrées par `computeOdds`. */
const SLOT_SYMBOL_ORDER_COUNT = 216;

function labelFor(symbol: SymbolId | null, multiplier: number): string {
  if (symbol === null || multiplier === 0) return 'Sans gain';
  return `Gain ${SLOT_SYMBOLS[symbol].name} · ×${multiplier}`;
}
