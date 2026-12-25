import { describe, expect, it } from 'vitest';
import { chips } from '../src/core/money/chips';
import { createSeededRng } from '../src/core/rng/random-source';
import { readAt } from '../src/core/utils/guards';
import {
  MINES,
  exactRtp,
  multiplierFor,
  survivalChance,
  cashoutValue,
} from '../src/games/mines/config';
import {
  buildBoard,
  isBusted,
  isMine,
  reveal,
  safeCount,
  tileState,
} from '../src/games/mines/engine';
import {
  CRASH,
  TARGETS,
  expectedReturnFor,
  flightDuration,
  survivalAt,
} from '../src/games/crash/config';
import {
  chanceToReach,
  drawCrashPoint,
  martingaleRisk,
  sampleDistribution,
} from '../src/games/crash/engine';

/* ------------------------------------------------------------------ */
/* Mines                                                              */
/* ------------------------------------------------------------------ */

const TILES = Array.from({ length: 25 }, (_, index) => index);

describe('Champ de Mines · probabilités', () => {
  it('survit à 100 % avant le premier clic', () => {
    expect(survivalChance(3, 0)).toBe(1);
    expect(multiplierFor(3, 0)).toBe(1);
  });

  it('donne la survie exacte au premier coup', () => {
    expect(survivalChance(1, 1)).toBeCloseTo(24 / 25, 10);
    expect(survivalChance(3, 1)).toBeCloseTo(22 / 25, 10);
    expect(survivalChance(24, 1)).toBeCloseTo(1 / 25, 10);
  });

  it('multiplicateur = 1 / probabilité, moins la marge de 1 %', () => {
    const mines = 3;
    const picks = 4;
    const fair = 1 / survivalChance(mines, picks);
    expect(survivalChance(mines, picks)).toBeGreaterThan(0);
    expect(multiplierFor(mines, picks)).toBeLessThanOrEqual(fair * 0.99 + 0.0001);
    expect(multiplierFor(mines, picks)).toBeGreaterThan(1);
  });

  it('le multiplicateur croît avec chaque case sûre', () => {
    for (const mines of MINES.mineOptions) {
      let previous = 1;
      for (let picks = 1; picks <= Math.min(12, MINES.tiles - mines); picks += 1) {
        const value = multiplierFor(mines, picks);
        expect(value, `${mines} bombes · ${picks} cases`).toBeGreaterThan(previous);
        previous = value;
      }
    }
  });

  it('maintient le retour à 99 % moins l’arrondi, quel que soit le réglage', () => {
    for (const mines of MINES.mineOptions) {
      for (const picks of [1, 2, 5, 10]) {
        if (picks > MINES.tiles - mines) continue;
        const rtp = exactRtp(mines, picks);
        expect(rtp, `${mines}/${picks}`).toBeLessThanOrEqual(99);
        expect(rtp, `${mines}/${picks}`).toBeGreaterThan(98.9);
      }
    }
  });

  it('ne permet jamais de dépasser le nombre de cases sûres', () => {
    const board = buildBoard(createSeededRng(2), 24);
    expect(safeCount(board)).toBe(1);
    expect(multiplierFor(24, 1)).toBeGreaterThan(20);
    // Palier injouable : le multiplicateur reste au dernier palier réel, jamais infini.
    expect(survivalChance(24, 2)).toBe(0);
    expect(Number.isFinite(multiplierFor(24, 7))).toBe(true);
    expect(multiplierFor(24, 7)).toBe(multiplierFor(24, 1));
  });
});

describe('Champ de Mines · plateau', () => {
  it('place le bon nombre de bombes, sans doublon', () => {
    const rng = createSeededRng(8);
    for (const count of MINES.mineOptions) {
      const board = buildBoard(rng, count);
      expect(board.mines).toHaveLength(count);
      expect(new Set(board.mines).size).toBe(count);
      expect(board.mines.every((tile) => tile >= 0 && tile < 25)).toBe(true);
    }
  });

  it('révèle une case sûre sans muter le plateau d’origine', () => {
    const board = buildBoard(createSeededRng(4), 3);
    const safe = readAt(
      TILES.filter((tile) => !isMine(board, tile)),
      0,
      'case sure',
    );
    const next = reveal(board, safe);

    expect(next.revealed).toEqual([safe]);
    expect(board.revealed).toEqual([]); // immutabilité
    expect(isBusted(next)).toBe(false);
  });

  it('fait exploser le tour sur une bombe', () => {
    const board = buildBoard(createSeededRng(6), 5);
    const mine = readAt(board.mines, 0, 'bombe');
    const blown = reveal(board, mine);
    expect(isBusted(blown)).toBe(true);
    expect(blown.exploded).toBe(mine);
    expect(() => reveal(blown, 1)).toThrow();
  });

  it('refuse la même case deux fois', () => {
    const board = buildBoard(createSeededRng(9), 2);
    const safe = readAt(
      TILES.filter((tile) => !board.mines.includes(tile)),
      0,
      'case sure',
    );
    const once = reveal(board, safe);
    expect(() => reveal(once, safe)).toThrow('déjà retournée');
  });

  it('ne révèle pas les bombes avant la fin', () => {
    const board = buildBoard(createSeededRng(10), 3);
    const hidden = TILES.filter((tile) => !board.mines.includes(tile));
    const first = reveal(board, readAt(hidden, 0, 'case sure'));
    for (const tile of hidden.slice(1)) {
      expect(tileState(first, tile)).toBe('hidden');
    }
  });

  it('paie le multiplicateur annoncé, arrondi à l’entier inférieur', () => {
    const stake = chips(97);
    const picks = 3;
    const payout = cashoutValue(stake, 3, picks);
    expect(Number(payout)).toBe(Math.floor(97 * multiplierFor(3, picks)));
  });
});

describe('Champ de Mines · simulation', () => {
  it('rend 99 % moins l’arrondi, à 1 bombe comme à 15', () => {
    for (const mines of [1, 3, 15]) {
      const rng = createSeededRng(31 + mines);
      // Stratégie fixe : s'arrêter après 4 cases sûres.
      let staked = 0;
      let paid = 0;
      const rounds = 40_000;
      for (let i = 0; i < rounds; i += 1) {
        // Stratégie à plat : quatre cases au hasard, puis retrait. Aucune habileté possible.
        let board = buildBoard(rng, mines);
        staked += 100;
        let busted = false;
        while (board.revealed.length < 4 && !busted) {
          let tile = rng.int(MINES.tiles);
          while (board.revealed.includes(tile)) tile = rng.int(MINES.tiles);
          board = reveal(board, tile);
          if (isBusted(board)) busted = true;
        }
        if (!busted) paid += Number(cashoutValue(chips(100), mines, 4));
      }
      const rtp = (paid / staked) * 100;

      // Bande de quatre écarts-types, calculée depuis la loi du jeu : à 15 bombes, un palier à 60×
      // sur 40 000 mains a une variance énorme, et une borne fixe serait soit fausse, soit inutile.
      const p = survivalChance(mines, 4);
      const m = multiplierFor(mines, 4);
      const standardError = (Math.sqrt(m * m * p * (1 - p)) / Math.sqrt(rounds)) * 100;
      expect(
        Math.abs(rtp - 100 * p * m),
        `${mines} bombes · ${standardError.toFixed(2)} points d'erreur`,
      ).toBeLessThan(4 * standardError);
      expect(100 * p * m).toBeGreaterThan(98.9);
      expect(100 * p * m).toBeLessThanOrEqual(99);
    }
  });

  it('gagne plus rarement mais plus gros quand on ajoute des bombes', () => {
    const hits = MINES.mineOptions.map((mines) => multiplierFor(mines, 5));
    const chances = MINES.mineOptions.map((mines) => survivalChance(mines, 5));
    expect(Math.max(...hits)).toBeGreaterThan(Math.min(...hits));
    expect(Math.min(...chances)).toBeLessThan(Math.max(...chances));
    // mais le retour reste plat :
    const rtps = MINES.mineOptions
      .filter((mines) => MINES.tiles - mines >= 5)
      .map((mines) => exactRtp(mines, 5));
    expect(Math.max(...rtps) - Math.min(...rtps)).toBeLessThan(0.15);
  });
});

/* ------------------------------------------------------------------ */
/* Crash                                                              */
/* ------------------------------------------------------------------ */

describe('L’Aviateur · loi de chute', () => {
  it('ne descend jamais sous 1,00 × et respecte le plafond', () => {
    const rng = createSeededRng(13);
    for (let i = 0; i < 20_000; i += 1) {
      const point = drawCrashPoint(rng);
      expect(point).toBeGreaterThanOrEqual(1);
      expect(point).toBeLessThanOrEqual(CRASH.ceiling);
      // Deux décimales, tolérance flottante près (1.01 * 100 vaut 100.99999999999999).
      expect(Math.abs(point * 100 - Math.round(point * 100)), String(point)).toBeLessThan(1e-9);
    }
  });

  it('laisse 1 % des tours partir immédiatement', () => {
    const shares = sampleDistribution(100_000, createSeededRng(17));
    expect(shares['1.00']).toBeGreaterThan(0.4);
    expect(shares['1.00']).toBeLessThan(3.5);
  });

  it('donne environ une chance sur deux d’atteindre 1,98 ×', () => {
    const shares = sampleDistribution(100_000, createSeededRng(23));
    const underTwo =
      (shares['1.00'] ?? 0) + (shares['1.01 - 1.50'] ?? 0) + (shares['1.51 - 2.00'] ?? 0);
    expect(underTwo).toBeGreaterThan(48);
    expect(underTwo).toBeLessThan(52);
  });

  it('applique la formule affichée à la table : 0,99 / x', () => {
    expect(survivalAt(1)).toBe(1);
    expect(survivalAt(2)).toBeCloseTo(0.495, 4);
    expect(survivalAt(10)).toBeCloseTo(0.099, 4);
    expect(chanceToReach(3)).toBeCloseTo(survivalAt(3), 10);
  });

  it('garde la loi et le tirage d’accord', () => {
    // Croisement essentiel : la probabilité annoncée au joueur doit être celle du moteur.
    const rng = createSeededRng(101);
    const rounds = 200_000;
    let reached = 0;
    for (let i = 0; i < rounds; i += 1) {
      if (drawCrashPoint(rng) >= 2) reached += 1;
    }
    expect(reached / rounds).toBeGreaterThan(0.475);
    expect(reached / rounds).toBeLessThan(0.515);
    expect(survivalAt(2)).toBeGreaterThan(0.475);
    expect(survivalAt(2)).toBeLessThan(0.515);
  });

  it('rend 99 % à chaque palier : la Martingale n’a rien à gratter', () => {
    for (const target of TARGETS) {
      expect(expectedReturnFor(target), `${target}×`).toBeGreaterThanOrEqual(98.9);
      expect(expectedReturnFor(target), `${target}×`).toBeLessThanOrEqual(99);
    }
  });

  it('chiffre le piège de la martingale', () => {
    const risk = martingaleRisk(2, 8);
    expect(risk.totalStaked).toBe(255); // 1+2+4+…+128
    expect(risk.edgePerRound).toBeLessThanOrEqual(0);
    expect(risk.chanceOfTenLossesInARow).toBeGreaterThan(0);
    expect(risk.chanceOfTenLossesInARow).toBeLessThan(1);
  });

  it('fait durer le vol plus longtemps pour un palier plus haut', () => {
    expect(flightDuration(2)).toBeGreaterThan(flightDuration(1.2));
    expect(flightDuration(10)).toBeGreaterThan(flightDuration(2));
  });
});
