/**
 * Sources d'aléatoire injectables.
 *
 * Deux implémentations, une interface :
 *  - `createSeededRng` : PRNG déterministe (mulberry32). Utilisé par les tests et par les
 *    fonctions « rejouer une main », où l'on veut un tirage reproductible.
 *  - `createCryptoRng` : entropie navigateur (`crypto.getRandomValues`). Utilisé en jeu réel,
 *    pour qu'aucun tirage ne soit prévisible.
 *
 * Un moteur de jeu reçoit toujours une `RandomSource` en paramètre : il ne touche jamais
 * `Math.random()` lui-même. C'est ce qui rend les tables auditable et rejouables.
 */

import { readAt } from '../utils/guards';

export interface RandomSource {
  /** Description courte, ex. `seed:12345` — utile dans les logs et snapshots de test. */
  readonly label: string;
  /** Flottant dans [0, 1). */
  next(): number;
  /** Entier dans [0, maxExclusive). */
  int(maxExclusive: number): number;
  /** Tirage uniforme dans une liste non vide. */
  pick<T>(items: readonly T[]): T;
}

/** Graine entière à partir de l'entropie navigateur (pour un seed non reproductible). */
export function randomSeed(): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  const [seed = 0] = buffer;
  return seed;
}

/**
 * mulberry32 : petit PRNG 32 bits, rapide, distribution correcte pour un jeu de divertissement.
 * Ce n'est PAS un générateur cryptographique — d'où `createCryptoRng` pour le mode réel.
 */
export function createSeededRng(seed: number): RandomSource {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return buildSource(`seed:${seed >>> 0}`, next);
}

/** Source branchée sur l'entropie du navigateur. */
export function createCryptoRng(): RandomSource {
  const buffer = new Uint32Array(1);

  const next = (): number => {
    crypto.getRandomValues(buffer);
    const [draw = 0] = buffer;
    return draw / 4294967296;
  };

  return buildSource('crypto', next);
}

function buildSource(label: string, next: () => number): RandomSource {
  return {
    label,
    next,
    int: (maxExclusive: number): number => {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
        throw new RangeError(`int() attend un entier > 0, reçu ${maxExclusive}.`);
      }
      return Math.floor(next() * maxExclusive);
    },
    pick: <T>(items: readonly T[]): T => {
      if (items.length === 0) throw new RangeError('pick() sur une liste vide.');
      return readAt(items, Math.floor(next() * items.length), 'pick()');
    },
  };
}

/** Mélange de Fisher-Yates, sans muter l'entrée. */
export function shuffle<T>(items: readonly T[], rng: RandomSource): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = rng.int(i + 1);
    const head = readAt(result, i, 'shuffle()');
    const tail = readAt(result, j, 'shuffle()');
    result[i] = tail;
    result[j] = head;
  }
  return result;
}
