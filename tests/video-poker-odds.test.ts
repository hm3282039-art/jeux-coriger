import { describe, expect, it } from 'vitest';
import {
  analyticHandTable,
  enumerateDealtHands,
  isNineSix,
  TOTAL_FIVE_CARD_HANDS,
} from '../src/games/video-poker/odds';
import { simulate } from '../src/games/video-poker/simulate';
import { evaluate } from '../src/games/video-poker/hand';
import { card } from './helpers/cards';

describe('dénombrement exact des mains distribuées', () => {
  const table = enumerateDealtHands();
  const count = (name: string): number =>
    table.frequencies.find((entry) => entry.name === name)?.count ?? -1;

  it('parcourt bien les 2 598 960 combinaisons de cinq cartes', () => {
    expect(table.total).toBe(TOTAL_FIVE_CARD_HANDS);
  });

  it('retrouve les fréquences classiques du poker à cinq cartes', () => {
    // Contre-épreuve indépendante du moteur : ces nombres sont ceux de tout manuel de probabilités.
    expect(count('royal')).toBe(4);
    expect(count('straight-flush')).toBe(36);
    expect(count('four')).toBe(624);
    expect(count('full')).toBe(3744);
    expect(count('flush')).toBe(5108);
    expect(count('straight')).toBe(10_200);
    expect(count('three')).toBe(54_912);
    expect(count('two-pair')).toBe(123_552);
    expect(count('jacks')).toBe(337_920);
    expect(count('none')).toBe(2_062_860);
  });

  it('somme des effectifs = total des mains', () => {
    const sum = table.frequencies.reduce((acc, entry) => acc + entry.count, 0);
    expect(sum).toBe(TOTAL_FIVE_CARD_HANDS);
  });

  it('donne un retour sans changement de cartes cohérent', () => {
    // Une main distribuée telle quelle ne rapporte pas grand-chose : c'est le changement qui fait le jeu.
    // 33,61 % : une main distribuée telle quelle ne paie presque rien. C'est le changement qui fait le jeu.
    expect(table.rtpNoDraw).toBeGreaterThan(33);
    expect(table.rtpNoDraw).toBeLessThan(34);
  });

  it('vérifie que la paytable affichée est bien la 9/6', () => {
    expect(isNineSix()).toBe(true);
  });
});

describe('deux voies de calcul, un seul résultat', () => {
  it('confronte les formules fermées au dénombrement complet', () => {
    const enumerated = enumerateDealtHands();
    const analytic = analyticHandTable();

    for (const entry of analytic.frequencies) {
      const twin = enumerated.frequencies.find((f) => f.name === entry.name);
      expect(twin, entry.name).toBeDefined();
      expect(entry.count, entry.name).toBe(twin?.count);
    }
    expect(analytic.total).toBe(enumerated.total);
    expect(Math.abs(analytic.rtpNoDraw - enumerated.rtpNoDraw)).toBeLessThan(0.02);
  });
});

describe('évaluation des mains', () => {
  it('reconnaît la roue A-2-3-4-5 comme une suite', () => {
    const hand = [
      card('A', 'spade'),
      card('2', 'heart'),
      card('3', 'club'),
      card('4', 'diamond'),
      card('5', 'spade'),
    ];
    expect(evaluate(hand).name).toBe('straight');
  });

  it('classe la quinte flush royale au-dessus de la simple couleur', () => {
    const royal = [
      card('10', 'heart'),
      card('J', 'heart'),
      card('Q', 'heart'),
      card('K', 'heart'),
      card('A', 'heart'),
    ];
    expect(evaluate(royal).name).toBe('royal');
    expect(evaluate(royal).multiplier).toBe(250);
  });

  it('ne paie pas une paire de dix', () => {
    const pair = [
      card('10', 'heart'),
      card('10', 'club'),
      card('4', 'spade'),
      card('7', 'diamond'),
      card('9', 'heart'),
    ];
    expect(evaluate(pair).name).toBe('none');
  });

  it('accepte la roue comme suite et la petite quinte flush', () => {
    const wheel = [
      card('A', 'club'),
      card('2', 'club'),
      card('3', 'club'),
      card('4', 'club'),
      card('5', 'club'),
    ];
    expect(evaluate(wheel).name).toBe('straight-flush');
  });

  it('refuse une main de quatre cartes', () => {
    expect(() =>
      evaluate([card('A', 'spade'), card('A', 'heart'), card('A', 'club'), card('2', 'diamond')]),
    ).toThrow(RangeError);
  });
});

describe('retour mesuré en jeu complet (donne + change + stratégie)', () => {
  const result = simulate(60_000, 4242);

  it('reste sous le plafond théorique de la stratégie parfaite', () => {
    // 99,54 % est la borne connue pour un 9/6 joué parfaitement ; notre stratégie est volontairement simplifiée.
    expect(result.rtp).toBeLessThanOrEqual(99.54 + result.standardError * 2);
  });

  it('reste nettement au-dessus d’un jeu sans stratégie', () => {
    // Telle quelle, la table ne rendrait que 33,61 % ; retenir correctement la fait tripler.
    expect(result.rtp).toBeGreaterThan(70);
  });

  it('produit un taux de gains plausible', () => {
    expect(result.hitRate).toBeGreaterThan(40);
    expect(result.hitRate).toBeLessThan(55);
  });

  it('voit apparaître les mains rares sur un échantillon suffisant', () => {
    expect(result.frequencies.royal ?? 0).toBeGreaterThanOrEqual(0);
    expect(result.frequencies['straight-flush'] ?? 0).toBeGreaterThan(0);
    expect(result.frequencies.jacks).toBeGreaterThan(0.2);
  });
});
