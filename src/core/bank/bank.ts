import { ECONOMY } from '../../config';
import { chips, type Chips } from '../money/chips';
import type { Transaction, TransactionKind } from './ledger';
import { Ledger } from './ledger';

export interface BankSnapshot {
  readonly balance: Chips;
  readonly transactions: readonly Transaction[];
}

/**
 * Cagnotte du joueur.
 *
 * Point d'entrée UNIQUE pour toucher au solde. Un moteur de jeu ne connaît pas la Bank :
 * il renvoie un résultat de tour, et la session encaisse. Cette séparation garantit qu'aucune
 * table ne peut créditer ou débiter deux fois la même mise.
 */
export class Bank {
  private readonly ledger: Ledger;

  constructor(
    startingBalance: Chips = chips(ECONOMY.startingBalance),
    restored?: readonly Transaction[],
  ) {
    this.ledger = new Ledger(startingBalance, restored ?? []);
  }

  get balance(): Chips {
    return this.ledger.balance;
  }

  /** Le joueur peut-il tenir cette mise ? (utilisé pour griser les boutons) */
  affords(amount: Chips): boolean {
    return this.balance >= amount;
  }

  /** Retire une mise. Lève `GameActionError` via le journal si le solde est insuffisant. */
  stake(amount: Chips, gameId: string, label = 'Mise'): Transaction {
    return this.record('bet', amount, gameId, label);
  }

  /** Crédite un gain (le `payout` inclut la mise rendue sur un push). */
  credit(amount: Chips, gameId: string, label = 'Gain'): Transaction {
    if (amount === 0) {
      // Un push à 0 ne doit pas polluer le journal : on renvoie une écriture nulle sans l'écrire.
      return this.nullEntry('payout', gameId, label);
    }
    return this.record('payout', amount, gameId, label);
  }

  /** Dotation (première ouverture, bonus, renflouage). */
  grant(
    amount: Chips,
    kind: Extract<TransactionKind, 'grant' | 'bonus' | 'refill'>,
    label: string,
  ): Transaction {
    return this.record(kind, amount, null, label);
  }

  history(limit?: number): Transaction[] {
    return this.ledger.recent(limit);
  }

  totalStaked(): Chips {
    return this.ledger.totalOf('bet');
  }

  totalPaid(): Chips {
    return this.ledger.totalOf('payout');
  }

  snapshot(): BankSnapshot {
    return { balance: this.balance, transactions: this.ledger.toJSON() };
  }

  private record(
    kind: TransactionKind,
    amount: Chips,
    gameId: string | null,
    label: string,
  ): Transaction {
    return this.ledger.record(kind, amount, gameId, label);
  }

  private nullEntry(kind: TransactionKind, gameId: string, label: string): Transaction {
    return {
      id: 'tx-zero',
      at: new Date().toISOString(),
      kind,
      amount: chips(0),
      balanceAfter: this.balance,
      gameId,
      label,
    };
  }
}
