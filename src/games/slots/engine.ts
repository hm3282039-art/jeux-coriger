import { chips, type Chips } from '../../core/money/chips';
import type { RandomSource } from '../../core/rng/random-source';
import { readAt } from '../../core/utils/guards';
import type { RoundOutcome } from '../game-contract';
import { SLOT_SYMBOLS, type SymbolId } from './config';
import { bands, evaluate, type Band, type SlotWin } from './odds';

/**
 * Moteur de la machine à sous.
 *
 * Fonctions pures : `drawPositions` tire les positions d'arrêt, `resolveSpin` calcule le gain.
 * Aucune ne touche la cagnotte ni le DOM — l'état d'une partie se reconstruit donc à partir d'une
 * graine, ce qui permet de rejouer et de tester un spin à l'unité.
 */

/** Position d'arrêt sur une bande : index + symbole + index dans la fenêtre d'animation. */
export interface ReelLanding {
  readonly reel: number;
  readonly stopIndex: number;
  readonly symbol: SymbolId;
  /** Décalage visuel (symbole juste au-dessus) pour l'effet de rouleau. */
  readonly symbolAbove: SymbolId;
}

export interface SlotSpinResult {
  readonly landings: readonly ReelLanding[];
  readonly win: SlotWin;
  readonly stake: Chips;
  readonly payout: Chips;
  readonly outcome: RoundOutcome;
}

/** Tire un index d'arrêt par bande, selon les poids. */
export function drawPositions(
  rng: RandomSource,
  reelBands: readonly Band[] = bands(),
): readonly number[] {
  return reelBands.map((band, reel) => {
    // Tirage pondéré : on parcourt la bande jusqu'à consommer le poids tombé.
    const roll = rng.int(band.length);
    let cursor = 0;
    for (let index = 0; index < band.stops.length; index += 1) {
      const stop = readAt(band.stops, index, `bande ${reel}`);
      cursor += stop.weight;
      if (roll < cursor) return index;
    }
    return 0;
  });
}

/** Traduit les positions d'arrêt en symboles affichés. */
export function landingsFor(
  positions: readonly number[],
  reelBands: readonly Band[] = bands(),
): ReelLanding[] {
  return positions.map((position, reel) => {
    const band = readAt(reelBands, reel, 'bandes');
    const stop = readAt(band.stops, position, `bande ${reel}`);
    const above = readAt(
      band.stops,
      (position + band.stops.length - 1) % band.stops.length,
      `bande ${reel}`,
    );
    return {
      reel,
      stopIndex: position,
      symbol: stop.symbol,
      symbolAbove: above.symbol,
    };
  });
}

/** Évalue un spin : positions -> symboles -> combinaison -> paiement. */
export function resolveSpin(positions: readonly number[], stake: Chips): SlotSpinResult {
  const landings = landingsFor(positions);
  const symbols = landings.map((landing) => landing.symbol);
  const win = evaluate(symbols);
  const payout = chips(stake * win.multiplier);
  const net = payout - stake;

  return {
    landings,
    win,
    stake,
    payout,
    outcome: {
      stake,
      payout,
      headline: win.headline,
      details: describe(win, symbols),
      verdict: net > 0 ? 1 : net === 0 ? 0 : -1,
    },
  };
}

function describe(win: SlotWin, symbols: readonly SymbolId[]): string[] {
  const faces = symbols.map(
    (symbol) => `${SLOT_SYMBOLS[symbol].glyph} ${SLOT_SYMBOLS[symbol].name}`,
  );
  if (win.kind === 'none') return [faces.join(' · ')];
  return [faces.join(' · '), `Multiplicateur ×${win.multiplier}`];
}

/** Un tour complet, de la graine au paiement : pratique pour les tests et les rejouages. */
export function spinOnce(rng: RandomSource, stake: Chips): SlotSpinResult {
  return resolveSpin(drawPositions(rng), stake);
}
