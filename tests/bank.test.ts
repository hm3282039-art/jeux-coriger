import { describe, expect, it } from 'vitest';
import { Bank } from '../src/core/bank/bank';
import { chips } from '../src/core/money/chips';
import { GameActionError } from '../src/core/utils/guards';

describe('Bank', () => {
  it('démarre sur la dotation demandée', () => {
    const bank = new Bank(chips(1_000));
    expect(bank.balance).toBe(1_000);
    expect(bank.history()[0]?.kind).toBe('grant');
  });

  it('débite une mise et crédite un gain, en gardant le solde cohérent', () => {
    const bank = new Bank(chips(1_000));
    bank.stake(chips(250), 'slots', 'Mise');
    expect(bank.balance).toBe(750);
    bank.credit(chips(1_000), 'slots', 'Gain');
    expect(bank.balance).toBe(1_750);
    expect(bank.totalStaked()).toBe(250);
    expect(bank.totalPaid()).toBe(1_000);
  });

  it('refuse un débit qui passerait en négatif', () => {
    const bank = new Bank(chips(100));
    expect(() => bank.stake(chips(250), 'slots', 'Mise')).toThrow(GameActionError);
    expect(bank.balance).toBe(100);
    expect(bank.history()).toHaveLength(1);
  });

  it('n’écrit rien pour un gain nul (push)', () => {
    const bank = new Bank(chips(500));
    bank.stake(chips(100), 'blackjack', 'Mise');
    const before = bank.history().length;
    bank.credit(chips(0), 'blackjack', 'Égalité');
    expect(bank.history().length).toBe(before);
    expect(bank.balance).toBe(400);
  });

  it('borne la taille du journal et préserve le solde', () => {
    const bank = new Bank(chips(10));
    for (let i = 0; i < 400; i += 1) {
      bank.credit(chips(1), 'slots', 'Gain');
    }
    const history = bank.history();
    expect(history.length).toBeLessThanOrEqual(250);
    expect(bank.balance).toBe(410);
  });

  it('recalcule exactement le solde depuis le journal restauré', () => {
    const bank = new Bank(chips(1_000));
    bank.stake(chips(300), 'slots', 'Mise');
    bank.credit(chips(900), 'slots', 'Gain');
    const snapshot = bank.snapshot();

    const restored = new Bank(chips(1_000), snapshot.transactions);
    expect(restored.balance).toBe(snapshot.balance);
    expect(restored.balance).toBe(1_600);
  });

  it('survit à plusieurs troncatures consécutives, même quand le report devient négatif', () => {
    // Régression : au-delà de 250 écritures, `trim` réécrit la tête du journal. Si les écritures
    // écartées étaient déjà soldées par un report, le report suivant vaut négatif — et `chips()`
    // levait. Le cas se présentait après quelques minutes de jeu réel.
    // Dotation, puis un tour perdant de 1 jeton ; un renflouage dès que la cagnotte menace.
    const bank = new Bank(chips(500));
    let expected = 500;
    for (let i = 0; i < 1_200; i += 1) {
      if (expected < 50) {
        bank.grant(chips(1_000), 'refill', 'Renflouage');
        expected += 1_000;
      }
      bank.stake(chips(10), 'roulette', `Tapis ${i}`);
      bank.credit(chips(9), 'roulette', `Case ${i % 37}`);
      expected -= 1;
    }

    expect(Number(bank.balance)).toBe(expected);
    const entries = bank.snapshot().transactions;
    expect(entries.length).toBeLessThanOrEqual(250);
    expect(entries.filter((entry) => entry.system === true).length).toBeGreaterThan(0);

    // Le journal tronqué doit rester un journal : le recalcul depuis les écritures redonne le solde.
    const replay = entries.reduce<number>(
      (sum, entry) => sum + (entry.kind === 'bet' ? -Number(entry.amount) : Number(entry.amount)),
      0,
    );
    expect(replay).toBe(expected);
  });

  it('exclut les écritures de report des totaux de mise et de gain', () => {
    const bank = new Bank(chips(100));
    for (let i = 0; i < 600; i += 1) {
      bank.stake(chips(1), 'slots', 'Mise');
      bank.credit(chips(1), 'slots', 'Gain');
    }
    // Les reports synthétiques ne doivent pas gonfler ce que le joueur a réellement misé.
    expect(bank.totalPaid()).toBeLessThanOrEqual(600);
    expect(bank.totalStaked()).toBeLessThanOrEqual(600);
    expect(bank.balance).toBe(100);
  });

  it('recalcule le solde après restauration d’un journal tronqué', () => {
    const bank = new Bank(chips(300));
    for (let i = 0; i < 700; i += 1) {
      bank.stake(chips(5), 'mines', 'Grille');
      bank.credit(chips(6), 'mines', 'Retrait');
    }
    const snapshot = bank.snapshot();
    const restored = new Bank(chips(300), snapshot.transactions);
    expect(restored.balance).toBe(snapshot.balance);
    expect(restored.totalStaked()).toBe(bank.totalStaked());
    expect(restored.totalPaid()).toBe(bank.totalPaid());
  });

  it('rejette un montant non entier', () => {
    const bank = new Bank(chips(100));
    expect(() => chips(10.5)).toThrow(RangeError);
    expect(() => chips(-1)).toThrow(RangeError);
    expect(() => bank.credit(10.5 as never, 'slots', 'x')).toThrow(GameActionError);
  });
});
