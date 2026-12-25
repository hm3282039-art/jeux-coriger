import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../src/core/rng/random-source';
import { chips } from '../src/core/money/chips';
import {
  BET_SPECS,
  POCKET_COUNT,
  RED_NUMBERS,
  WHEEL_ORDER,
  pocketColor,
  type BetKind,
} from '../src/games/roulette/config';
import {
  betReturn,
  betWins,
  betKey,
  settleBets,
  spinPocket,
  describeIndependence,
} from '../src/games/roulette/engine';
import {
  ALL_BET_KINDS,
  americanComparison,
  computeRouletteRtp,
  oddsFor,
} from '../src/games/roulette/odds';
import type { PlacedBet } from '../src/games/roulette/config';

/**
 * La roulette est la table la plus simple à auditer : 37 cases, des mises qui se dénombrent.
 * Chaque test part d'un comptage indépendant du moteur (les cases gagnantes sont comptées une à
 * une) pour vérifier que `BET_SPECS` ne raconte pas une histoire différente de la roue.
 */

function bet(kind: PlacedBet['kind'], value: number | null = null, amount = 10): PlacedBet {
  return { key: betKey(kind, value), kind, value, amount: chips(amount), label: kind };
}

describe('structure de la roue', () => {
  it('contient 37 cases distinctes de 0 à 36', () => {
    expect(WHEEL_ORDER).toHaveLength(POCKET_COUNT);
    expect([...WHEEL_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 37 }, (_, i) => i));
  });

  it('compte 18 rouges, 18 noires, un zéro', () => {
    expect(RED_NUMBERS).toHaveLength(18);
    const colours = WHEEL_ORDER.map(pocketColor);
    expect(colours.filter((c) => c === 'red')).toHaveLength(18);
    expect(colours.filter((c) => c === 'black')).toHaveLength(18);
    expect(colours.filter((c) => c === 'zero')).toHaveLength(1);
  });

  it('alterne les couleurs sur la roue autant que le permet le zéro', () => {
    // Une roue réelle ne met jamais deux rouges côte à côte sauf exception du 5/10 et 20/25/26 :
    // on vérifie au moins qu'aucune série de trois mêmes couleurs n'existe.
    const colours = WHEEL_ORDER.map(pocketColor);
    for (let i = 0; i < colours.length; i += 1) {
      const trio = [colours[i], colours[(i + 1) % 37], colours[(i + 2) % 37]];
      expect(new Set(trio).size, `série ${trio.join('/')}`).toBeGreaterThan(1);
    }
  });
});

describe('cases gagnantes de chaque mise', () => {
  it('compte exactement les cases annoncées par la paytable', () => {
    const pockets = Array.from({ length: 37 }, (_, index) => index);
    const probes: readonly { kind: BetKind; value: number | null }[] = [
      { kind: 'straight', value: 17 },
      { kind: 'red', value: null },
      { kind: 'black', value: null },
      { kind: 'even', value: null },
      { kind: 'odd', value: null },
      { kind: 'low', value: null },
      { kind: 'high', value: null },
      { kind: 'dozen', value: 2 },
      { kind: 'column', value: 3 },
    ];

    for (const probe of probes) {
      const spec = BET_SPECS[probe.kind];
      const winning = pockets.filter((pocket) => betWins(bet(probe.kind, probe.value), pocket));
      expect(winning.length, `${spec.label}`).toBe(spec.cover);
      expect(oddsFor(probe.kind).cover, spec.label).toBe(spec.cover);
      // Le paiement compense exactement la rareté : toutes les mises rendent la même part.
      expect(Math.round((spec.cover / 37) * (spec.net + 1) * 10_000) / 100).toBeCloseTo(97.3, 1);
    }
  });

  it('un plein gagne uniquement sur sa case', () => {
    const seventeen = bet('straight', 17);
    expect(betWins(seventeen, 17)).toBe(true);
    expect(betWins(seventeen, 18)).toBe(false);
    expect(betWins(seventeen, 0)).toBe(false);
  });

  it('le zéro emporte tout sauf le plein sur zéro', () => {
    for (const kind of ALL_BET_KINDS) {
      if (kind === 'straight') continue;
      expect(betWins(bet(kind, 1), 0), `${kind} sur zéro`).toBe(false);
    }
    expect(betWins(bet('straight', 0), 0)).toBe(true);
  });

  it('range correctement rouges, pairs, douzaines et colonnes', () => {
    expect(betWins(bet('red'), 32)).toBe(true);
    expect(betWins(bet('black'), 32)).toBe(false);
    expect(betWins(bet('even'), 2)).toBe(true);
    expect(betWins(bet('odd'), 2)).toBe(false);
    expect(betWins(bet('low'), 18)).toBe(true);
    expect(betWins(bet('high'), 19)).toBe(true);
    expect(betWins(bet('dozen', 1), 12)).toBe(true);
    expect(betWins(bet('dozen', 1), 13)).toBe(false);
    expect(betWins(bet('column', 1), 1)).toBe(true);
    expect(betWins(bet('column', 1), 4)).toBe(true);
    expect(betWins(bet('column', 2), 2)).toBe(true);
  });
});

describe('paiements', () => {
  it('paie 36 fois la mise sur un plein, 3 sur une douzaine, 2 sur une chance', () => {
    expect(betReturn(bet('straight', 17, 10), 17)).toBe(chips(360));
    expect(betReturn(bet('dozen', 1, 10), 5)).toBe(chips(30));
    expect(betReturn(bet('red', null, 10), 5)).toBe(chips(20));
    expect(betReturn(bet('red', null, 10), 0)).toBe(chips(0));
  });

  it('solde un tapis multi-cases', () => {
    // 5 est rouge et impair : le plein tombe (360), le rouge aussi (40), l'impair est perdu.
    const result = settleBets(
      [bet('red', null, 20), bet('straight', 5, 10), bet('even', null, 30)],
      5,
    );
    expect(result.pocket).toBe(5);
    expect(Number(result.totals.staked)).toBe(60);
    expect(Number(result.totals.paid)).toBe(400);
    expect(result.lines.filter((line) => line.won).map((line) => line.bet.kind)).toEqual([
      'red',
      'straight',
    ]);
  });
});

describe('chances annoncées', () => {
  it('rend 97,30 % sur toutes les mises de la table', () => {
    expect(computeRouletteRtp()).toBe(97.3);
    for (const kind of ALL_BET_KINDS) {
      expect(oddsFor(kind).rtp, kind).toBeCloseTo(97.3, 1);
    }
  });

  it('coûte 2,70 % à cause du seul zéro', () => {
    expect(100 - computeRouletteRtp()).toBeCloseTo(2.7, 1);
  });

  it('montre ce qu’ajoute le double zéro américain', () => {
    const american = americanComparison();
    expect(american.rtp).toBeCloseTo(94.74, 1);
    expect(american.extraLoss).toBeCloseTo(2.56, 1);
    expect(american.rtp).toBeLessThan(computeRouletteRtp());
  });

  it('dénombre les chances simples sur 37 cases', () => {
    expect(oddsFor('red').cover).toBe(18);
    expect(oddsFor('straight').cover).toBe(1);
    expect(BET_SPECS.dozen.net).toBe(2);
    expect(BET_SPECS.red.net).toBe(1);
  });
});

describe('boule et mémoire', () => {
  it('tire dans les 37 cases, sans jamais sortir de la roue', () => {
    const rng = createSeededRng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 4_000; i += 1) {
      const pocket = spinPocket(rng);
      expect(pocket).toBeGreaterThanOrEqual(0);
      expect(pocket).toBeLessThan(37);
      seen.add(pocket);
    }
    expect(seen.size).toBe(37);
  });

  it('répartit les cases de façon uniforme sur un grand échantillon', () => {
    const rng = createSeededRng(21);
    const counts = new Array<number>(37).fill(0);
    const rounds = 37_000;
    for (let i = 0; i < rounds; i += 1) {
      const pocket = spinPocket(rng);
      counts[pocket] = (counts[pocket] ?? 0) + 1;
    }
    const expected = rounds / 37;
    for (const count of counts) {
      expect(count).toBeGreaterThan(expected * 0.7);
      expect(count).toBeLessThan(expected * 1.3);
    }
  });

  it('rappelle au joueur que la roue n’a pas de mémoire', () => {
    const rouge = [32, 19, 21, 25, 34, 27];
    const warning = describeIndependence(rouge, 23);
    expect(warning).toContain('pas de mémoire');
    expect(describeIndependence([32, 19], 23)).toBeNull();
    expect(describeIndependence([], 23)).toBeNull();
  });
});

/**
 * Vérification du RTP par simulation : le moteur paie, on compte.
 * Indépendant de `oddsFor` — ici on ne lit que les montants.
 */
describe('retour mesuré sur la roue', () => {
  it('tombe à 97,3 % sur 400 000 tours misés sur le rouge', () => {
    const rng = createSeededRng(1988);
    let staked = 0;
    let paid = 0;
    for (let i = 0; i < 400_000; i += 1) {
      const result = settleBets([bet('red', null, 10)], spinPocket(rng));
      staked += Number(result.totals.staked);
      paid += Number(result.totals.paid);
    }
    // Une chance simple a une variance faible : 400 000 tours suffisent à deux décimales près.
    expect((paid / staked) * 100).toBeGreaterThanOrEqual(97);
    expect((paid / staked) * 100).toBeLessThanOrEqual(97.6);
  });

  it('ne change rien de miser sur un plein plutôt que sur une couleur', () => {
    // Sur un plein, la variance est énorme (36× la mise une fois sur 37) : on dénombre les 37 cases
    // au lieu de tirer au sort. Le résultat est exact, et il tombe sur le même 97,30 %.
    let staked = 0;
    let paid = 0;
    for (let pocket = 0; pocket < 37; pocket += 1) {
      const result = settleBets([bet('straight', 17, 10)], pocket);
      staked += Number(result.totals.staked);
      paid += Number(result.totals.paid);
    }
    expect(staked).toBe(370);
    expect(paid).toBe(360);
    expect((paid / staked) * 100).toBeCloseTo(97.3, 1);
  });
});
