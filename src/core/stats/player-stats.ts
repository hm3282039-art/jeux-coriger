import { chips, type Chips } from '../money/chips';
import { payoutRatio } from '../money/chips';

export interface GameTally {
  readonly rounds: number;
  readonly wagered: Chips;
  readonly paid: Chips;
  readonly wins: number;
}

export interface PlayerStatsSnapshot {
  readonly wagered: Chips;
  readonly paid: Chips;
  /** Retour au joueur observé, en %, figé au moment du relevé. */
  readonly rtp: number;
  readonly rounds: number;
  readonly wins: number;
  readonly biggestWin: Chips;
  readonly byGame: Record<string, GameTally>;
}

export interface RoundReport {
  readonly gameId: string;
  readonly stake: Chips;
  readonly payout: Chips;
}

/**
 * Statistiques joueur, dérivées des tours joués.
 *
 * Volontairement séparé de la Bank : la Bank dit combien on a, les Stats disent comment on en est
 * arrivé là (TRP observé, taux de gain, plus gros tour). Les deux sont persistés, mais une seule
 * écriture par tour : `recordRound`.
 */
export class PlayerStats {
  private wagered: Chips = chips(0);
  private paid: Chips = chips(0);
  private rounds = 0;
  private wins = 0;
  private biggestWin: Chips = chips(0);
  private readonly byGame: Record<string, GameTally> = {};

  recordRound(report: RoundReport): void {
    const { gameId, stake, payout } = report;
    this.wagered = chips(this.wagered + stake);
    this.paid = chips(this.paid + payout);
    this.rounds += 1;

    const net = payout - stake;
    if (net > 0) this.wins += 1;
    if (net > this.biggestWin) this.biggestWin = chips(net);

    const tally = this.byGame[gameId] ?? { rounds: 0, wagered: chips(0), paid: chips(0), wins: 0 };
    this.byGame[gameId] = {
      rounds: tally.rounds + 1,
      wagered: chips(tally.wagered + stake),
      paid: chips(tally.paid + payout),
      wins: tally.wins + (net > 0 ? 1 : 0),
    };
  }

  /** Volume total misé, en jetons. */
  get totalWagered(): Chips {
    return this.wagered;
  }

  /** Retour au joueur observé, en % : 100 = break-even, <100 = la maison (fictive) gagne. */
  get observedRtp(): number {
    return payoutRatio(this.wagered, this.paid);
  }

  get winRate(): number {
    return this.rounds === 0 ? 0 : Math.round((this.wins / this.rounds) * 100);
  }

  /** Position nette : gains - mises. Négatif = on a perdu ses jetons fictifs. */
  get netPosition(): number {
    return this.paid - this.wagered;
  }

  tallyFor(gameId: string): GameTally | undefined {
    return this.byGame[gameId];
  }

  snapshot(): PlayerStatsSnapshot {
    return {
      wagered: this.wagered,
      paid: this.paid,
      rtp: this.observedRtp,
      rounds: this.rounds,
      wins: this.wins,
      biggestWin: this.biggestWin,
      byGame: Object.fromEntries(
        Object.entries(this.byGame).map(([id, tally]) => [id, { ...tally }]),
      ),
    };
  }

  hydrate(snapshot: PlayerStatsSnapshot): void {
    this.wagered = snapshot.wagered;
    this.paid = snapshot.paid;
    this.rounds = snapshot.rounds;
    this.wins = snapshot.wins;
    this.biggestWin = snapshot.biggestWin;
    for (const [id, tally] of Object.entries(snapshot.byGame)) {
      this.byGame[id] = { ...tally };
    }
  }
}
