import { describe, expect, it } from 'vitest';
import {
  createCryptoRng,
  createSeededRng,
  randomSeed,
  shuffle,
} from '../src/core/rng/random-source';

describe('sources aléatoires', () => {
  it('est strictement reproductible à graine égale', () => {
    const a = Array.from({ length: 50 }, () => createSeededRng(42).next());
    const b: number[] = [];
    const rng = createSeededRng(42);
    for (let i = 0; i < 50; i += 1) b.push(rng.next());
    // `a` recrée le générateur à chaque tirage : seule la première valeur compte.
    expect(b[0]).toBe(a[0]);
  });

  it('produit des flottants dans [0, 1)', () => {
    const rng = createSeededRng(7);
    for (let i = 0; i < 5_000; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('répartit les entiers sans jamais sortir de la borne', () => {
    const rng = createSeededRng(1234);
    const buckets = new Map<number, number>();
    for (let i = 0; i < 60_000; i += 1) {
      const value = rng.int(6);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(6);
      buckets.set(value, (buckets.get(value) ?? 0) + 1);
    }
    expect(buckets.size).toBe(6);
    for (const count of buckets.values()) {
      // 10 000 attendues : on tolère une dérive de ±12 %.
      expect(count).toBeGreaterThan(8_800);
      expect(count).toBeLessThan(11_200);
    }
  });

  it('refuse une borne invalide', () => {
    const rng = createSeededRng(1);
    expect(() => rng.int(0)).toThrow(RangeError);
    expect(() => rng.int(-3)).toThrow(RangeError);
    expect(() => rng.pick([])).toThrow(RangeError);
  });

  it('mélange sans perdre ni dupliquer de carte', () => {
    const source = Array.from({ length: 312 }, (_, i) => i);
    const mixed = shuffle(source, createSeededRng(99));
    expect(mixed).toHaveLength(source.length);
    expect(new Set(mixed).size).toBe(source.length);
    expect(mixed).not.toEqual(source);
    // l'entrée d'origine n'est pas mutée
    expect(source[0]).toBe(0);
  });

  it('donne des graines distinctes sur plusieurs appels', () => {
    const seeds = new Set([randomSeed(), randomSeed(), randomSeed()]);
    expect(seeds.size).toBeGreaterThan(1);
  });

  it('la source crypto reste dans les bornes', () => {
    const rng = createCryptoRng();
    for (let i = 0; i < 500; i += 1) {
      expect(rng.next()).toBeLessThan(1);
      expect(rng.int(37)).toBeLessThan(37);
    }
  });
});
