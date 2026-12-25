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

  it('rejette un montant non entier', () => {
    const bank = new Bank(chips(100));
    expect(() => chips(10.5)).toThrow(RangeError);
    expect(() => chips(-1)).toThrow(RangeError);
    expect(() => bank.credit(10.5 as never, 'slots', 'x')).toThrow(GameActionError);
  });
});
