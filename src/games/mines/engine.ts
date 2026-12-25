import { MINES } from './config';
import type { RandomSource } from '../../core/rng/random-source';
import { GameActionError, readAt } from '../../core/utils/guards';
import { chips, type Chips } from '../../core/money/chips';

/**
 * Moteur de Champ de Mines.
 *
 * Le plateau est un tableau de 25 booléens figé au début du tour. Rien ici ne dépend de l'UI, et
 * l'UI n'a aucun moyen de savoir où sont les bombes : `mineAt` n'est appelée qu'après la révélation
 * ou à la fin du tour.
 */

export interface MinesBoard {
  readonly mines: readonly number[];
  readonly revealed: readonly number[];
  readonly exploded: number | null;
}

export type TileState = 'hidden' | 'safe' | 'mine' | 'uncovered-mine';

export function emptyBoard(): MinesBoard {
  return { mines: [], revealed: [], exploded: null };
}

/** Place `count` bombes par échantillonnage sans remise (partial Fisher-Yates). */
export function buildBoard(rng: RandomSource, count: number): MinesBoard {
  if (count < 1 || count >= MINES.tiles) {
    throw new GameActionError(`Nombre de bombes invalide : ${count}.`);
  }
  const positions = Array.from({ length: MINES.tiles }, (_, index) => index);
  const mines: number[] = [];

  for (let i = 0; i < count; i += 1) {
    // On tire dans la zone encore libre [i, n), puis on échange : les bombes occupent [0, count).
    const swap = i + rng.int(positions.length - i);
    const chosen = readAt(positions, swap, 'grille');
    mines.push(chosen);
    positions[swap] = readAt(positions, i, 'grille');
    positions[i] = chosen;
  }

  return { mines: mines.sort((a, b) => a - b), revealed: [], exploded: null };
}

export function isMine(board: MinesBoard, tile: number): boolean {
  return board.mines.includes(tile);
}

export function picks(board: MinesBoard): number {
  return board.revealed.length;
}

export function isBusted(board: MinesBoard): boolean {
  return board.exploded !== null;
}

export function tileState(board: MinesBoard, tile: number): TileState {
  if (board.revealed.includes(tile)) return 'safe';
  if (isMine(board, tile)) return board.exploded === tile ? 'uncovered-mine' : 'hidden';
  if (board.exploded !== null && isMine(board, tile)) return 'uncovered-mine';
  return 'hidden';
}

/**
 * Retourne un NOUVEAU plateau : `reveal` ne mute jamais l'entrée.
 *
 * C'est ce qui permet de rejouer un tour pour le comprendre, et de tester le moteur sans état
 * caché. Un clic sur une bombe fixe `exploded` et le tour est fini.
 */
export function reveal(board: MinesBoard, tile: number): MinesBoard {
  if (isBusted(board)) throw new GameActionError('Le tour est terminé.');
  if (board.revealed.includes(tile)) throw new GameActionError('Cette case est déjà retournée.');
  if (tile < 0 || tile >= MINES.tiles) throw new GameActionError(`Case hors grille : ${tile}.`);

  if (isMine(board, tile)) {
    return { ...board, exploded: tile };
  }
  return { ...board, revealed: [...board.revealed, tile] };
}

/** Gain d'un encaissement à `picks` cases sûres (0 si le plateau est vide ou explosé). */
export function cashoutFor(board: MinesBoard, stake: Chips, multiplier: number): Chips {
  if (isBusted(board) || board.revealed.length === 0) return chips(0);
  return chips(Math.floor(Number(stake) * multiplier));
}

/** Affiche toutes les bombes restantes : utilisé à l'encaissement et à l'explosion. */
export function remainingMines(board: MinesBoard): readonly number[] {
  return board.mines.filter((mine) => mine !== board.exploded);
}

export function gridSide(): number {
  return GRID;
}

const GRID = Math.round(Math.sqrt(MINES.tiles));

/** Index d'une case à partir de sa ligne et sa colonne (affiche only). */
export function tileIndex(row: number, column: number): number {
  return row * GRID + column;
}

export function tileRowTile(tile: number): { row: number; column: number } {
  return { row: Math.floor(tile / GRID), column: tile % GRID };
}

/** Cases sans bombe du plateau : c'est le nombre maximal de paliers atteignables. */
export function safeCount(board: MinesBoard): number {
  return MINES.tiles - board.mines.length;
}
