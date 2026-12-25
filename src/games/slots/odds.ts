import {
  SLOT_PAYTABLE,
  SLOT_STRIPS,
  SLOT_SYMBOLS,
  type PayEntry,
  type ReelStop,
  type SymbolId,
} from './config';
import { readAt } from '../../core/utils/guards';

/**
 * Mathématique de la machine, calculée — pas devinée.
 *
 * Chaque bande est une liste de positions pondérées. On énumère les probabilités des trois
 * rouleaux pour déduire exactement l'RTP, la fréquence de gain et les chances de jackpot.
 * Ces nombres alimentent l'écran « Chances » de la table et les tests : la machine ne peut pas
 * mentir au joueur.
 */

export interface Band {
  readonly stops: readonly ReelStop[];
  readonly length: number;
  /** Probabilité que la bande s'arrête sur chaque symbole. */
  readonly chance: Readonly<Record<SymbolId, number>>;
}

export type WinKind = 'triple' | 'pair' | 'none';

export interface SlotWin {
  readonly kind: WinKind;
  readonly symbol: SymbolId | null;
  readonly multiplier: number;
  readonly headline: string;
}

/** Toutes les probabilités partent de zéro : évite un `undefined` silencieux plus bas. */
function zeroedChances(): Record<SymbolId, number> {
  return { cherry: 0, lemon: 0, bell: 0, star: 0, diamond: 0, seven: 0 };
}

export function entryFor(symbol: SymbolId): PayEntry {
  const entry = SLOT_PAYTABLE.find((candidate) => candidate.symbol === symbol);
  if (entry === undefined) throw new RangeError(`Symbole sans entrée de paytable : ${symbol}`);
  return entry;
}

export function bands(): Band[] {
  return SLOT_STRIPS.map((stops, reel) => {
    const length = stops.reduce((sum, stop) => sum + stop.weight, 0);
    if (length <= 0) throw new RangeError(`Bande ${reel} de longueur nulle.`);
    const chance = zeroedChances();
    for (const stop of stops) {
      chance[stop.symbol] += stop.weight / length;
    }
    return { stops, length, chance };
  });
}

function label(symbol: SymbolId): string {
  return SLOT_SYMBOLS[symbol].name;
}

/** Combinaison gagnante d'un alignement (règle : ligne unique, lecture gauche → droite). */
export function evaluate(symbols: readonly SymbolId[]): SlotWin {
  const first = readAt(symbols, 0, 'rouleau 1');
  const second = readAt(symbols, 1, 'rouleau 2');
  const third = readAt(symbols, 2, 'rouleau 3');

  if (first === second && second === third) {
    const entry = entryFor(first);
    return {
      kind: entry.triple > 0 ? 'triple' : 'none',
      symbol: first,
      multiplier: entry.triple,
      headline: `Triplé ${label(first)} · ×${entry.triple}`,
    };
  }

  if (first === second) {
    const entry = entryFor(first);
    return {
      kind: entry.pair > 0 ? 'pair' : 'none',
      symbol: first,
      multiplier: entry.pair,
      headline: `Paire ${label(first)} · ×${entry.pair}`,
    };
  }

  return { kind: 'none', symbol: null, multiplier: 0, headline: 'Aucune ligne' };
}

export interface SymbolOdds {
  readonly symbol: SymbolId;
  /** Chance de voir le triplé, exprimée en « 1 sur N ». */
  readonly tripleOdds: number;
  readonly triple: number;
  readonly pair: number;
}

export interface SlotOdds {
  /** Retour au joueur théorique, en % (96 => la maison fictive encaisse 4 %). */
  readonly rtp: number;
  /** Pourcentage de tours rapportant au moins la paire. */
  readonly hitFrequency: number;
  readonly tripleOdds: number;
  readonly jackpotOdds: number;
  readonly perSymbol: readonly SymbolOdds[];
}

/** RTP et fréquences, par énumération exacte des combinaisons des trois bandes. */
export function computeOdds(): SlotOdds {
  const [reel1, reel2, reel3] = bands() as [Band, Band, Band];
  const symbols = Object.keys(reel1.chance) as SymbolId[];

  let weighted = 0;
  let hits = 0;
  let triples = 0;
  let jackpot = 0;

  for (const a of symbols) {
    for (const b of symbols) {
      for (const c of symbols) {
        const p = reel1.chance[a] * reel2.chance[b] * reel3.chance[c];
        const win = evaluate([a, b, c]);
        if (win.kind !== 'none') {
          weighted += p * win.multiplier;
          hits += p;
        }
        if (win.kind === 'triple') triples += p;
        if (a === 'seven' && b === 'seven' && c === 'seven') jackpot += p;
      }
    }
  }

  const tripleSevenChance = reel1.chance.seven * reel2.chance.seven * reel3.chance.seven;

  return {
    rtp: round2(weighted * 100),
    hitFrequency: round2(hits * 100),
    tripleOdds: oddsOf(triples),
    jackpotOdds: oddsOf(jackpot === 0 ? tripleSevenChance : jackpot),
    perSymbol: symbols.map((symbol) => ({
      symbol,
      tripleOdds: oddsOf(reel1.chance[symbol] * reel2.chance[symbol] * reel3.chance[symbol]),
      triple: entryFor(symbol).triple,
      pair: entryFor(symbol).pair,
    })),
  };
}

/** Transforme une probabilité en cote « 1 sur N » lisible. */
export function oddsOf(probability: number): number {
  if (probability <= 0) return Number.POSITIVE_INFINITY;
  return Math.round(1 / probability);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
