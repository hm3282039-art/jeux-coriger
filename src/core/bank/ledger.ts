import { chips, type Chips } from '../money/chips';
import { assertWholeChips, GameActionError } from '../utils/guards';
import { ECONOMY } from '../../config';

/** Nature du mouvement. Le sens comptable est dérivé, jamais stocké. */
export type TransactionKind = 'grant' | 'bonus' | 'bet' | 'payout' | 'refill';

export const TRANSACTION_KINDS: readonly TransactionKind[] = [
  'grant',
  'bonus',
  'bet',
  'payout',
  'refill',
];

/** Sens comptable de chaque nature. */
export const TRANSACTION_DIRECTION: Record<TransactionKind, 'in' | 'out'> = {
  grant: 'in',
  bonus: 'in',
  refill: 'in',
  bet: 'out',
  payout: 'in',
};

export interface Transaction {
  readonly id: string;
  /** Horodatage ISO-8601. */
  readonly at: string;
  readonly kind: TransactionKind;
  /** Toujours positif : le sens est porté par `kind`. */
  readonly amount: Chips;
  /** Solde juste après l'écriture — permet un contrôle de cohérence à la relecture. */
  readonly balanceAfter: Chips;
  /** Identifiant de la table concernée, ou `null` pour une opération de banque. */
  readonly gameId: string | null;
  /** Libellé lisible (« Gains · Blackjack »). */
  readonly label: string;
  /**
   * Écriture d'écriture comptable : le report de solde créé par la troncature du journal.
   * Elle rétablit l'équilibre du recalcul mais ne décrit aucun mouvement réel, donc elle est
   * exclue des totaux de mise et de gain.
   */
  readonly system?: boolean;
}

let sequence = 0;

function nextId(): string {
  sequence += 1;
  return `tx-${Date.now().toString(36)}-${sequence.toString(36)}`;
}

/**
 * Journal des mouvements de cagnotte.
 *
 * Invobservable : on n'écrase jamais un solde en silence, on append une écriture.
 * Le solde est donc toujours recalculable depuis le journal — c'est ce qui rend l'état
 * vérifiable en test et récupérable après un plantage.
 */
export class Ledger {
  private readonly entries: Transaction[] = [];

  /**
   * @param opening  Dotation initiale (utilisée seulement si aucun journal n'est restauré).
   * @param seeded   Écritures restaurées depuis un point de sauvegarde, dans l'ordre chronologique.
   */
  constructor(opening: Chips, seeded: readonly Transaction[] = []) {
    if (seeded.length > 0) {
      this.entries.push(...seeded);
    } else {
      this.push('grant', opening, null, 'Dotation initiale');
    }
  }

  get balance(): Chips {
    // Somme en `number` brut : un préfixe du journal peut passer sous zéro (le report de pertes
    // antérieures est écrit en premier), seule la somme finale est un solde.
    return chips(
      this.entries.reduce<number>(
        (running, entry) =>
          TRANSACTION_DIRECTION[entry.kind] === 'in'
            ? running + entry.amount
            : running - entry.amount,
        0,
      ),
    );
  }

  /** Enregistre un mouvement. Lève si l'écriture ferait passer le solde en négatif. */
  record(kind: TransactionKind, amount: Chips, gameId: string | null, label: string): Transaction {
    return this.push(kind, amount, gameId, label);
  }

  /** solde courant - delta, positif, entier, et jamais un solde négatif en sortie. */
  private push(
    kind: TransactionKind,
    amount: Chips,
    gameId: string | null,
    label: string,
  ): Transaction {
    assertWholeChips(amount, 'Montant');
    const before = this.balance;
    const after = TRANSACTION_DIRECTION[kind] === 'in' ? before + amount : before - amount;
    if (after < 0) {
      throw new GameActionError(
        `Écriture refusée (${kind} de ${amount}) : solde insuffisant (${before}).`,
      );
    }

    const entry: Transaction = {
      id: nextId(),
      at: new Date().toISOString(),
      kind,
      amount: chips(amount),
      balanceAfter: chips(after),
      gameId,
      label,
    };
    this.entries.push(entry);
    this.trim();
    return entry;
  }

  /** Dernières écritures, les plus récentes en tête. */
  recent(limit: number = ECONOMY.maxLedgerEntries): Transaction[] {
    return this.entries.slice(-limit).reverse();
  }

  totalOf(kind: TransactionKind): Chips {
    return this.entries.reduce<Chips>(
      (sum, entry) =>
        entry.kind === kind && entry.system !== true ? chips(sum + entry.amount) : sum,
      chips(0),
    );
  }

  toJSON(): Transaction[] {
    return this.entries.map((entry) => ({ ...entry }));
  }

  /**
   * Compaction : on borne la taille du journal persisté.
   * La première écriture survivante est réécrite en « grant » égal au solde courant, de sorte
   * que le recalcul du solde depuis le journal tronqué reste exact.
   */
  private trim(): void {
    const budget = ECONOMY.maxLedgerEntries;
    if (this.entries.length <= budget) return;

    const kept = this.entries.slice(-(budget - 1));
    // L'ancrage doit valoir « solde avant les écritures gardées » : on retranche leur somme du
    // solde courant. Une somme des écritures gardées (première intuition) écrasait la dotation.
    const keptSum = kept.reduce<number>(
      (running, entry) =>
        TRANSACTION_DIRECTION[entry.kind] === 'in'
          ? running + entry.amount
          : running - entry.amount,
      0,
    );
    const carry = Number(this.balance) - keptSum;

    // `carry` peut être négatif : le journal tronqué contenait plus de sorties que le solde actuel
    // ne le montre (un joueur qui a beaucoup perdu, puis regagné). Ancrer un montant négatif
    // faisait planter `chips()` au 251e mouvement — soit après quelques minutes de jeu réel.
    // On ancre donc dans le sens qui reste positif, grant ou retrait.
    const anchor: Transaction =
      carry >= 0
        ? {
            id: nextId(),
            at: kept[0]?.at ?? new Date().toISOString(),
            kind: 'grant',
            amount: chips(carry),
            balanceAfter: chips(carry),
            gameId: null,
            label: 'Solde reporté',
            system: true,
          }
        : {
            id: nextId(),
            at: kept[0]?.at ?? new Date().toISOString(),
            kind: 'bet',
            amount: chips(-carry),
            balanceAfter: chips(0),
            gameId: null,
            label: 'Report de pertes antérieures',
            system: true,
          };

    this.entries.length = 0;
    this.entries.push(anchor, ...kept);
  }
}
