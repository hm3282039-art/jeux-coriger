/**
 * Le Mur des Paris — épreuves entièrement inventées.
 *
 * Ce qui est réel ici : la façon dont un bookmaker construit une cote. Ce qui ne l'est pas : tout
 * le reste. Aucune équipe, aucun athlète, aucune compétition, aucun calendrier ne renvoient au sport
 * véritable. Une cote n'est pas une information sur le monde, c'est un prix — et le montrer sur des
 * rencontres fictives évite deux pièges : laisser croire que le modèle sait quelque chose sur un
 * match vrai, et donner au joueur un terrain où il croit avoir un avis.
 *
 * Chaque épreuve déclare ses **probabilités réelles**. C'est l'inverse d'un vrai bookmaker, qui les
 * cache : ici tu vois la cote, la probabilité, et la marge qui sépare les deux.
 */

export type SelectionId = 'home' | 'draw' | 'away' | 'over' | 'under';

export interface Selection {
  readonly id: SelectionId;
  readonly label: string;
  /** Probabilité réelle, annoncée. Trois issues d'une même épreuve somment à 1. */
  readonly probability: number;
}

export interface Fixture {
  readonly id: string;
  readonly discipline: string;
  readonly home: string;
  readonly away: string;
  readonly moment: string;
  readonly selections: readonly Selection[];
}

/** Marge du bookmaker, en fraction du prix juste. 8 % → retour de 1 / 1,08 = 92,59 %. */
export const BOOK_MARGIN = 0.08;

export const FIXTURES: readonly Fixture[] = [
  {
    id: 'dirigeables',
    discipline: 'Course de dirigeables',
    home: 'Les Brumes de l’Est',
    away: 'Le Voltige No 7',
    moment: 'Dimanche · 14 h 30',
    selections: [
      { id: 'home', label: 'Les Brumes', probability: 0.46 },
      { id: 'draw', label: 'Égalité au mât', probability: 0.12 },
      { id: 'away', label: 'Le Voltige', probability: 0.42 },
    ],
  },
  {
    id: 'palets',
    discipline: 'Critérium de palets',
    home: 'L’École du Lac',
    away: 'Les Frères Cadran',
    moment: 'Dimanche · 16 h',
    selections: [
      { id: 'home', label: 'L’École du Lac', probability: 0.62 },
      { id: 'draw', label: 'Partage', probability: 0.08 },
      { id: 'away', label: 'Les Frères Cadran', probability: 0.3 },
    ],
  },
  {
    id: 'chimere',
    discipline: 'Derby des Chimères',
    home: 'Chimère du Nord',
    away: 'Chimère du Sud',
    moment: 'Samedi · 20 h 45',
    selections: [
      { id: 'home', label: 'Chimère du Nord', probability: 0.34 },
      { id: 'draw', label: 'Match nul', probability: 0.33 },
      { id: 'away', label: 'Chimère du Sud', probability: 0.33 },
    ],
  },
  {
    id: 'mires',
    discipline: 'Rallye des Mires',
    home: 'Écurie Mirage',
    away: 'Écurie Sirocco',
    moment: 'Samedi · 11 h',
    selections: [
      { id: 'home', label: 'Écurie Mirage', probability: 0.55 },
      { id: 'draw', label: 'Forfait partagé', probability: 0.05 },
      { id: 'away', label: 'Écurie Sirocco', probability: 0.4 },
    ],
  },
  {
    id: 'plumes',
    discipline: 'Concours de lancer de plumes',
    home: 'La Ligne Haute',
    away: 'La Ligne Basse',
    moment: 'Vendredi · 18 h 30',
    selections: [
      { id: 'over', label: 'Plus de 12 mètres', probability: 0.5 },
      { id: 'under', label: 'Moins de 12 mètres', probability: 0.5 },
    ],
  },
  {
    id: 'horloges',
    discipline: 'Concours d’horlogerie rapide',
    home: 'Atelier Numéro Douze',
    away: 'Atelier Numéro Trois',
    moment: 'Vendredi · 21 h',
    selections: [
      { id: 'home', label: 'Atelier 12', probability: 0.25 },
      { id: 'draw', label: 'Égalité à la seconde', probability: 0.15 },
      { id: 'away', label: 'Atelier 3', probability: 0.6 },
    ],
  },
];

/** Somme des probabilités d'une épreuve : doit faire 1, à l'arrondi près. */
export function probabilitiesTotal(fixture: Fixture): number {
  return Math.round(fixture.selections.reduce((sum, s) => sum + s.probability, 0) * 1000) / 1000;
}
