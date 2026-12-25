import type { Chips } from '../core/money/chips';

/** Fourchettes de mise d'une table. */
export interface BetLimits {
  readonly min: Chips;
  readonly max: Chips;
  /** Paliers proposés par l'interface (cliquer une case mise ce montant). */
  readonly steps: readonly Chips[];
}

/** Comment le RTP affiché a été obtenu — la transparence est une fonctionnalité. */
export type RtpBasis =
  /** Dénombrement exact depuis la table de gains (machine à sous). */
  | 'exact'
  /** Dépend du joueur : on affiche une fourchette documentée (blackjack). */
  | 'strategy-dependent'
  /** Estimation par simulation. */
  | 'measured'
  /** Fixé par construction : le multiplicateur est dérivé d'une marge connue (mines, crash). */
  | 'constructed';

/** Résultat d'un tour, dans un vocabulaire commun à toutes les tables. */
export interface RoundOutcome {
  readonly stake: Chips;
  /** Total rendu au joueur, mise incluse : 0 = perdu, stake = push, > stake = gagné. */
  readonly payout: Chips;
  /** Ligne affichée dans le bandeau de résultat. */
  readonly headline: string;
  /** Détails secondaires (détail des mains, combinaisons…). */
  readonly details: readonly string[];
  /** 1 = gagné, 0 = push, -1 = perdu. */
  readonly verdict: 1 | 0 | -1;
}

/**
 * Ce qu'une table expose au reste du jeu.
 *
 * La registry ne connaît que ça : identifiants, limites, RTP. Le lobby, le HUD et les statistiques
 * restent donc génériques — ajouter une table = un dossier dans `src/games/` + une ligne dans
 * `game-registry.ts`, sans retoucher l'interface.
 */
export interface GameDescriptor {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly limits: BetLimits;
  /**
   * Retour au joueur théorique en %, ou `null` quand il dépend de la stratégie du joueur.
   * Un nombre saisi à la main est interdit : soit il est calculé (`odds.ts`), soit il est `null`
   * accompagné de `rtpNote`.
   */
  readonly theoreticalRtp: number | null;
  readonly rtpBasis: RtpBasis;
  /** Phrase lisible qui remplace le chiffre quand il n'y a pas de RTP exact. */
  readonly rtpNote: string;
  /** Glyphes du carton de lobby (aucun asset). */
  readonly glyph: string;
  /** Regroupe les tables dans le hall : grandes tables, mini-jeux, paris. */
  readonly family: GameFamily;
  /** Trois à six phrases qui expliquent comment on joue, affichées dans la modale « Comment jouer ». */
  readonly howToPlay: readonly string[];
}

/** Familles de jeux du hall. */
export type GameFamily = 'tables' | 'mini' | 'paris';

export const FAMILY_LABELS: Record<GameFamily, string> = {
  tables: 'Les grandes tables',
  mini: 'Mini-jeux',
  paris: 'Paris sportifs fictifs',
};

/** Mise proposée par défaut : le plus petit palier que le solde autorise. */
export function defaultStake(limits: BetLimits, balance: Chips): Chips {
  const affordable = limits.steps.find((step) => step <= balance);
  return affordable ?? limits.min;
}

/** Aligne une mise souhaitée sur le palier de table le plus proche, dans la limite du solde. */
export function snapStake(limits: BetLimits, desired: Chips, balance: Chips): Chips {
  const ceiling = Math.min(Number(desired), Number(balance));
  return limits.steps.reduce<Chips>(
    (best, step) =>
      Math.abs(Number(step) - ceiling) < Math.abs(Number(best) - ceiling) ? step : best,
    limits.min,
  );
}
