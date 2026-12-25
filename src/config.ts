/**
 * Identité et réglages globaux du casino.
 *
 * Tout ce qui peut changer « gustativement » (nom, cagnotte de départ, valeurs des jetons,
 * bonus quotidien) vit ici : aucun fichier de jeu ou d'interface ne doit coder ces chiffres
 * en dur. C'est le seul endroit à éditer pour re-skincher l'économie du jeu.
 */

/** Nom commercial du casino fictif. */
export const BRAND = {
  name: 'Lucky Mirage',
  tagline: 'Le casino où rien n’est réel, sauf le plaisir.',
  /** Devise affichée partout. « MRL » = Mirage Loovers, unité 100 % fictive. */
  currency: 'jetons',
  currencyShort: 'JT',
} as const;

/** Monnaie du jeu : uniquement des entiers, jamais de flottants (zéro erreur d'arrondi). */
export const ECONOMY = {
  /** Cagnotte offerte à la première ouverture. */
  startingBalance: 1_000,
  /** Bonus réclamable une fois la cagnotte tombée à zéro. */
  bailoutAmount: 500,
  /** Bonus quotidien, si 20 h se sont écoulées depuis le dernier. */
  dailyBonus: 250,
  dailyBonusCooldownMs: 20 * 60 * 60 * 1_000,
  /** Valeurs du rack de jetons, de la plus petite à la plus grande. */
  denominations: [10, 25, 50, 100, 250, 500] as const,
  /** Mise plancher acceptée par toutes les tables. */
  minBet: 10,
  /** Garde-fou : borne haute du carnet de transactions conservées en mémoire. */
  maxLedgerEntries: 250,
} as const;

/** Clés et versions du point de sauvegarde. */
export const STORAGE = {
  key: 'lucky-mirage/save',
  /** Version du schéma écrit par cette build ; sert aux migrations. */
  schemaVersion: 1,
} as const;

/** Courbe de progression purement cosmétique (niveau + titre). */
export const PROGRESSION = {
  /** Jetons misés nécessaires pour passer chaque niveau : niveau n coûte n × 1 000. */
  chipsPerLevel: 1_000,
  titles: [
    'Curieux',
    'Habitué',
    'Joueur',
    'Éclairé',
    'Fidèle',
    'Fin stratège',
    'Haute figure',
    'Légende du Mirage',
  ],
} as const;

export interface GameConfig {
  readonly minBet: number;
  readonly maxBet: number;
  readonly betSteps: readonly number[];
}

/** Réglages par table ; `maxBet` reste un plafond de confort, pas une limite réelle d'argent. */
export const TABLE_CONFIGS: Record<'slots' | 'blackjack', GameConfig> = {
  slots: { minBet: 10, maxBet: 1_000, betSteps: [10, 25, 50, 100, 250, 500, 1_000] },
  blackjack: { minBet: 10, maxBet: 500, betSteps: [10, 25, 50, 100, 250, 500] },
};
