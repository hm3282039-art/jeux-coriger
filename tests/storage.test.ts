import { describe, expect, it } from 'vitest';
import { chips } from '../src/core/money/chips';
import { Persistence, createMemoryStore } from '../src/core/storage/persistence';
import { createEmptySave, parseSaveFile } from '../src/core/storage/save-file';

const KEY = 'test/save';

function persisting(store = createMemoryStore()) {
  return new Persistence({ store, key: KEY, debounceMs: 0 });
}

describe('persistance', () => {
  it('annonce une partie neuve quand le store est vide', () => {
    expect(persisting().load().status).toBe('fresh');
  });

  it('écrit puis relit à l’identique', () => {
    const store = createMemoryStore();
    const persistence = persisting(store);
    const save = createEmptySave(chips(1_500));
    persistence.queue(save);

    const loaded = persisting(store).load();
    expect(loaded.status).toBe('restored');
    expect(loaded.save?.wallet.balance).toBe(1_500);
    expect(loaded.save?.version).toBe(1);
  });

  it('jette un JSON corrompu sans lever', () => {
    const store = createMemoryStore();
    store.setItem(KEY, "{ ce n'est pas du json");
    const result = persisting(store).load();
    expect(result.status).toBe('discarded');
    expect(result.save).toBeNull();
  });

  it('refuse un objet au mauvais schéma', () => {
    expect(parseSaveFile(null)).toBeNull();
    expect(parseSaveFile({})).toBeNull();
    expect(parseSaveFile({ version: 0 })).toBeNull();
    expect(parseSaveFile({ version: 1 })).toBeNull();
    expect(parseSaveFile([])).toBeNull();
  });

  it('neutralise un solde falsifié (flottant ou négatif)', () => {
    const forged = {
      version: 1,
      savedAt: new Date().toISOString(),
      wallet: { balance: -42 },
      stats: { rounds: 4 },
      meta: {},
      preferences: {},
    };
    expect(parseSaveFile(forged)).toBeNull();
  });

  it('répare une écriture partiellement invalide', () => {
    const raw = {
      version: 1,
      savedAt: 'pas-une-date',
      wallet: {
        balance: 800,
        transactions: [
          { id: 'a', kind: 'grant', amount: 800, balanceAfter: 800 },
          { id: 'b', kind: 'chat', amount: 10, balanceAfter: 790 },
        ],
      },
      stats: {
        rounds: 3,
        wagered: 30,
        paid: 12.5,
        wins: 1,
        biggestWin: 9,
        byGame: { slots: { rounds: 3, wagered: 30, paid: 9, wins: 1 } },
      },
      meta: { createdAt: null, lastSeenAt: null, lastBonusAt: 'toujours pas', refills: 'deux' },
      preferences: { sound: false, reducedMotion: 'oui' },
    };

    const parsed = parseSaveFile(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.wallet.balance).toBe(800);
    expect(parsed?.wallet.transactions).toHaveLength(1); // l'écriture `chat` est écartée
    expect(parsed?.stats.paid).toBe(0); // 12,5 rejeté, retour à 0
    expect(parsed?.meta.refills).toBe(0); // 'deux' rejeté
    expect(parsed?.preferences.sound).toBe(false);
    expect(parsed?.preferences.reducedMotion).toBe(false); // 'oui' n'est pas un booléen
    expect(Number.isNaN(Date.parse(parsed?.meta.lastBonusAt ?? ''))).toBe(true);
  });

  it('un store absent désactive la sauvegarde sans casser la partie', () => {
    const persistence = new Persistence({ store: undefined, debounceMs: 0 });
    expect(persistence.available).toBe(false);
    expect(() => persistence.queue(createEmptySave(chips(100)))).not.toThrow();
    expect(persistence.load().status).toBe('fresh');
  });
});
