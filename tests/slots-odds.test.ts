import { describe, expect, it } from 'vitest';
import { SLOT_SYMBOLS, type SymbolId } from '../src/games/slots/config';
import { bands, computeOdds, entryFor, evaluate } from '../src/games/slots/odds';
import { drawPositions, spinOnce } from '../src/games/slots/engine';
import { chips } from '../src/core/money/chips';
import { createSeededRng } from '../src/core/rng/random-source';

const odds = computeOdds();

/**
 * La machine doit rester honnête : son RTP théorique est calculé, pas affirmé.
 * Ces tests verrouillent la table de gains — toute modification des poids ou des multiplicateurs
 * qui sortirait de la bande 93–97 % casse la build.
 */

describe('Mirage Reels · chances', () => {
  it('a une probabilité normalisée sur chaque bande', () => {
    for (const band of bands()) {
      const sum = Object.values(band.chance).reduce((acc, value) => acc + value, 0);
      expect(sum).toBeCloseTo(1, 10);
    }
  });

  it('garde un RTP théorique dans la bande de conception', () => {
    console.info(
      `[slots] RTP ${odds.rtp} % · fréquence de gain ${odds.hitFrequency} % · ` +
        `triplé 1/${odds.tripleOdds} · jackpot 1/${odds.jackpotOdds}`,
    );
    expect(odds.rtp).toBeGreaterThanOrEqual(93);
    expect(odds.rtp).toBeLessThanOrEqual(97);
  });

  it('paie moins pour une paire que pour un triplé, et croît avec la rareté', () => {
    const order: SymbolId[] = ['cherry', 'lemon', 'bell', 'star', 'diamond', 'seven'];
    let previousTriple = 0;
    for (const symbol of order) {
      const entry = entryFor(symbol);
      expect(entry.pair).toBeLessThan(entry.triple);
      expect(entry.triple).toBeGreaterThan(previousTriple);
      previousTriple = entry.triple;
    }
  });

  it('a une fréquence de gain jouable (entre 20 et 45 % des tours)', () => {
    expect(odds.hitFrequency).toBeGreaterThan(20);
    expect(odds.hitFrequency).toBeLessThan(45);
  });

  it('rend le jackpot plus rare que le triplé toutes catégories confondues', () => {
    expect(odds.jackpotOdds).toBeGreaterThan(odds.tripleOdds);
  });
});

describe('Mirage Reels · évaluation d’une ligne', () => {
  it('paie le triplé', () => {
    expect(evaluate(['bell', 'bell', 'bell'])).toMatchObject({ kind: 'triple', multiplier: 28 });
    expect(evaluate(['seven', 'seven', 'seven']).headline).toContain(SLOT_SYMBOLS.seven.name);
  });

  it('paie la paire lue depuis la gauche uniquement', () => {
    expect(evaluate(['lemon', 'lemon', 'cherry'])).toMatchObject({ kind: 'pair', multiplier: 2 });
    expect(evaluate(['cherry', 'lemon', 'lemon']).kind).toBe('none');
  });

  it('ne compte pas une paire masquée par un triplé', () => {
    const win = evaluate(['cherry', 'cherry', 'cherry']);
    expect(win.kind).toBe('triple');
    expect(win.multiplier).toBe(entryFor('cherry').triple);
  });

  it('refuse une ligne incomplète', () => {
    expect(() => evaluate(['cherry', 'cherry'])).toThrow(RangeError);
  });
});

describe('Mirage Reels · moteur', () => {
  it('tire des positions dans les bornes de chaque bande', () => {
    const rng = createSeededRng(2026);
    for (let i = 0; i < 2_000; i += 1) {
      const positions = drawPositions(rng);
      expect(positions).toHaveLength(3);
      positions.forEach((position, reel) => {
        const band = bands()[reel];
        expect(position).toBeGreaterThanOrEqual(0);
        expect(position).toBeLessThan(band?.stops.length ?? Number.POSITIVE_INFINITY);
      });
    }
  });

  it('est rejouable à graine égale', () => {
    const first = spinOnce(createSeededRng(77), chips(50));
    const second = spinOnce(createSeededRng(77), chips(50));
    expect(first.landings).toEqual(second.landings);
    expect(first.payout).toBe(second.payout);
  });

  it('paie exactement la valeur inscrite dans la paytable', () => {
    const rng = createSeededRng(4);
    for (let i = 0; i < 5_000; i += 1) {
      const result = spinOnce(rng, chips(25));
      const entry = result.win.symbol === null ? null : entryFor(result.win.symbol);
      const expected =
        result.win.kind === 'triple'
          ? (entry?.triple ?? 0)
          : result.win.kind === 'pair'
            ? (entry?.pair ?? 0)
            : 0;

      expect(result.win.multiplier).toBe(expected);
      expect(Number(result.payout)).toBe(25 * expected);
      expect(Number(result.outcome.stake)).toBe(25);
      expect([-1, 0, 1]).toContain(result.outcome.verdict);
      if (result.outcome.verdict === -1) expect(result.payout).toBe(0);
      if (result.outcome.verdict === 1) expect(result.win.symbol).not.toBeNull();
    }
  });

  it('converge vers l’RTP annoncé sur un grand nombre de tours', () => {
    const rng = createSeededRng(31337);
    const spins = 500_000;
    let wagered = 0;
    let paid = 0;
    for (let i = 0; i < spins; i += 1) {
      const result = spinOnce(rng, chips(10));
      wagered += 10;
      paid += Number(result.payout);
    }
    const observed = (paid / wagered) * 100;
    // Tolérance large, volontairement : le triplé « sept sacré » paie 450× la mise, donc un seul
    // hit déplace l'observé de ~2,2 points sur 200 000 tours. On vérifie la convergence, pas la
    // précision — l'exactitude est garantie par le dénombrement du test « RTP théorique ».
    expect(Math.abs(observed - odds.rtp)).toBeLessThan(2.5);
  });
});
