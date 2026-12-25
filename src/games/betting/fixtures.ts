/**
 * Paris Ligue 1 — une journée de Ligue 1 entièrement simulée.
 *
 * Les clubs portent leurs vrais noms et leurs vraies couleurs : c'est l'ambiance « site de paris
 * sportif » que la table veut donner. Les écussons affichés sont des blasons recréés en CSS aux
 * couleurs des clubs (initiales + bandes), pas les logos officiels, qui sont protégés.
 *
 * Ce qui reste fictif, et c'est écrit sur la page : les affiches ne sont pas le calendrier réel, et
 * chaque résultat est tiré dans les probabilités annoncées. Une cote n'est pas une information sur
 * un match vrai, c'est un prix — et le montrer avec les probabilités à côté est toute la raison
 * d'être de cette table.
 *
 * Chaque épreuve déclare ses **probabilités réelles** (victoire domicile / nul / victoire
 * extérieur), qui somment à 1. C'est l'inverse d'un vrai bookmaker, qui les cache : ici tu vois la
 * cote, la probabilité, et la marge qui sépare les deux.
 */

export type SelectionId = 'home' | 'draw' | 'away' | 'over' | 'under';

export interface Selection {
  readonly id: SelectionId;
  readonly label: string;
  /** Probabilité réelle, annoncée. Trois issues d'une même épreuve somment à 1. */
  readonly probability: number;
}

/** Motif de bande du blason, dessiné en CSS dans `composants/crest`. */
export type CrestPattern = 'vertical' | 'horizontal' | 'diagonal' | 'bands' | 'centre' | 'solid';

/** Un club de la journée : identité du mur et matière première du blason. */
export interface Team {
  readonly id: string;
  /** Nom complet (« Paris Saint-Germain »), pour le coupon et les phrases. */
  readonly name: string;
  /** Nom court affiché sur les lignes de matchs (« Paris SG »). */
  readonly short: string;
  /** Initiales cousues sur le blason. */
  readonly initials: string;
  /** Couleur principale du blason (hex, consommée par le CSS). */
  readonly primary: string;
  /** Couleur secondaire du motif. */
  readonly secondary: string;
  /** Couleur des initiales. */
  readonly textColor: string;
  readonly pattern: CrestPattern;
}

function club(
  id: string,
  name: string,
  short: string,
  initials: string,
  primary: string,
  secondary: string,
  textColor: string,
  pattern: CrestPattern,
): Team {
  return { id, name, short, initials, primary, secondary, textColor, pattern };
}

export const PSG = club(
  'psg',
  'Paris Saint-Germain',
  'Paris SG',
  'PSG',
  '#004170',
  '#da291c',
  '#ffffff',
  'centre',
);
export const OM = club(
  'om',
  'Olympique de Marseille',
  'Marseille',
  'OM',
  '#2faee0',
  '#ffffff',
  '#07395a',
  'vertical',
);
export const MONACO = club(
  'monaco',
  'AS Monaco',
  'Monaco',
  'ASM',
  '#e63312',
  '#ffffff',
  '#ffffff',
  'diagonal',
);
export const LYON = club(
  'lyon',
  'Olympique Lyonnais',
  'Lyon',
  'OL',
  '#003399',
  '#da0012',
  '#ffffff',
  'centre',
);
export const LILLE = club(
  'lille',
  'LOSC Lille',
  'Lille',
  'LOSC',
  '#14213d',
  '#e2001a',
  '#ffffff',
  'vertical',
);
export const LENS = club(
  'lens',
  'RC Lens',
  'Lens',
  'RCL',
  '#d2001f',
  '#f5b301',
  '#ffffff',
  'bands',
);
export const RENNES = club(
  'rennes',
  'Stade Rennais',
  'Rennes',
  'SRFC',
  '#e2001a',
  '#161616',
  '#ffffff',
  'vertical',
);
export const NICE = club(
  'nice',
  'OGC Nice',
  'Nice',
  'OGCN',
  '#e30613',
  '#1d1d1b',
  '#ffffff',
  'vertical',
);
export const NANTES = club(
  'nantes',
  'FC Nantes',
  'Nantes',
  'FCN',
  '#007a4d',
  '#f7d117',
  '#ffffff',
  'vertical',
);
export const TOULOUSE = club(
  'toulouse',
  'Toulouse FC',
  'Toulouse',
  'TFC',
  '#5b2a86',
  '#ffffff',
  '#ffffff',
  'vertical',
);
export const BREST = club(
  'brest',
  'Stade Brestois',
  'Brest',
  'SB29',
  '#e2001a',
  '#ffffff',
  '#ffffff',
  'vertical',
);
export const STRASBOURG = club(
  'strasbourg',
  'RC Strasbourg',
  'Strasbourg',
  'RCS',
  '#0055a4',
  '#ffffff',
  '#ffffff',
  'vertical',
);
export const AUXERRE = club(
  'auxerre',
  'AJ Auxerre',
  'Auxerre',
  'AJA',
  '#0046a8',
  '#ffffff',
  '#ffffff',
  'horizontal',
);
export const LE_HAVRE = club(
  'lehavre',
  'Le Havre AC',
  'Le Havre',
  'HAC',
  '#6ec6e8',
  '#002f6c',
  '#ffffff',
  'horizontal',
);
export const ANGERS = club(
  'angers',
  'Angers SCO',
  'Angers',
  'SCO',
  '#161616',
  '#ffffff',
  '#ffffff',
  'vertical',
);
export const LORIENT = club(
  'lorient',
  'FC Lorient',
  'Lorient',
  'FCL',
  '#ff6a00',
  '#161616',
  '#ffffff',
  'vertical',
);
export const METZ = club(
  'metz',
  'FC Metz',
  'Metz',
  'FCM',
  '#7a1f2b',
  '#ffffff',
  '#ffffff',
  'vertical',
);
export const ASSE = club(
  'asse',
  'AS Saint-Étienne',
  'Saint-Étienne',
  'ASSE',
  '#008a4b',
  '#ffffff',
  '#ffffff',
  'vertical',
);

/** Les dix-huit clubs de la journée simulée, dans l'ordre du classement ci-dessous. */
export const TEAMS: readonly Team[] = [
  PSG,
  OM,
  MONACO,
  LENS,
  LYON,
  LILLE,
  STRASBOURG,
  RENNES,
  NICE,
  TOULOUSE,
  BREST,
  NANTES,
  AUXERRE,
  LORIENT,
  ANGERS,
  LE_HAVRE,
  ASSE,
  METZ,
];

export interface Fixture {
  readonly id: string;
  readonly discipline: string;
  /** Compétition affichée (« Ligue 1 » partout sur cette journée). */
  readonly competition: string;
  /** Jour du week-end, pour les titres de groupes (« Vendredi », « Samedi »…). */
  readonly day: string;
  /** Nom complet de l'équipe à domicile. */
  readonly home: string;
  /** Nom complet de l'équipe à l'extérieur. */
  readonly away: string;
  readonly homeTeam: Team;
  readonly awayTeam: Team;
  /** « Samedi · 21 h 05 » — l'horaire de l'affiche, fictif comme le reste. */
  readonly moment: string;
  readonly stadium: string;
  /** L'affiche mise en avant en tête de page (le Classique). */
  readonly featured?: boolean;
  readonly selections: readonly Selection[];
}

/** Marge du bookmaker, en fraction du prix juste. 8 % → retour de 1 / 1,08 = 92,59 %. */
export const BOOK_MARGIN = 0.08;

function match(
  id: string,
  day: string,
  moment: string,
  stadium: string,
  homeTeam: Team,
  awayTeam: Team,
  probabilities: readonly [number, number, number],
  featured = false,
): Fixture {
  const [homeWin, draw, awayWin] = probabilities;
  return {
    id,
    discipline: 'Ligue 1',
    competition: 'Ligue 1',
    day,
    home: homeTeam.name,
    away: awayTeam.name,
    homeTeam,
    awayTeam,
    moment,
    stadium,
    ...(featured ? { featured: true } : {}),
    selections: [
      { id: 'home', label: homeTeam.name, probability: homeWin },
      { id: 'draw', label: 'Match nul', probability: draw },
      { id: 'away', label: awayTeam.name, probability: awayWin },
    ],
  };
}

/** La journée simulée : neuf affiches, du vendredi soir au Classique du dimanche. */
export const FIXTURES: readonly Fixture[] = [
  match(
    'monaco-lille',
    'Vendredi',
    'Vendredi · 20 h 45',
    'Stade Louis II',
    MONACO,
    LILLE,
    [0.42, 0.28, 0.3],
  ),
  match(
    'strasbourg-lens',
    'Samedi',
    'Samedi · 17 h 00',
    'Stade de la Meinau',
    STRASBOURG,
    LENS,
    [0.38, 0.3, 0.32],
  ),
  match(
    'lyon-nice',
    'Samedi',
    'Samedi · 19 h 00',
    'Parc Olympique Lyonnais',
    LYON,
    NICE,
    [0.46, 0.27, 0.27],
  ),
  match(
    'toulouse-angers',
    'Samedi',
    'Samedi · 21 h 05',
    'Stadium de Toulouse',
    TOULOUSE,
    ANGERS,
    [0.52, 0.27, 0.21],
  ),
  match(
    'brest-nantes',
    'Dimanche',
    'Dimanche · 15 h 00',
    'Stade Francis-Le Blé',
    BREST,
    NANTES,
    [0.44, 0.29, 0.27],
  ),
  match(
    'rennes-auxerre',
    'Dimanche',
    'Dimanche · 17 h 00',
    'Roazhon Park',
    RENNES,
    AUXERRE,
    [0.5, 0.27, 0.23],
  ),
  match(
    'lehavre-metz',
    'Dimanche',
    'Dimanche · 17 h 00',
    'Stade Océane',
    LE_HAVRE,
    METZ,
    [0.48, 0.28, 0.24],
  ),
  match(
    'lorient-asse',
    'Dimanche',
    'Dimanche · 19 h 00',
    'Stade du Moustoir',
    LORIENT,
    ASSE,
    [0.36, 0.29, 0.35],
  ),
  match(
    'psg-om',
    'Dimanche',
    'Dimanche · 20 h 45',
    'Parc des Princes',
    PSG,
    OM,
    [0.57, 0.24, 0.19],
    true,
  ),
];

/** Somme des probabilités d'une épreuve : doit faire 1, à l'arrondi près. */
export function probabilitiesTotal(fixture: Fixture): number {
  return Math.round(fixture.selections.reduce((sum, s) => sum + s.probability, 0) * 1000) / 1000;
}

/* ------------------------------------------------------------------ */
/* À-côtés de la page : classement et résultats récents (simulés).     */
/* ------------------------------------------------------------------ */

export interface StandingRow {
  readonly team: Team;
  readonly played: number;
  readonly points: number;
  /** Cinq derniers matchs : V (victoire), N (nul), D (défaite), du plus ancien au plus récent. */
  readonly form: string;
}

/** Classement fictif avant la journée simulée — douze journées, déjà jouées dans un autre passé. */
export const LIGUE1_STANDINGS: readonly StandingRow[] = [
  { team: PSG, played: 12, points: 31, form: 'VVNVV' },
  { team: OM, played: 12, points: 27, form: 'VNVVV' },
  { team: MONACO, played: 12, points: 25, form: 'VVDNV' },
  { team: LENS, played: 12, points: 23, form: 'NVVVN' },
  { team: LYON, played: 12, points: 22, form: 'DNVVV' },
  { team: LILLE, played: 12, points: 21, form: 'VDNVD' },
  { team: STRASBOURG, played: 12, points: 20, form: 'VNDVN' },
  { team: RENNES, played: 12, points: 19, form: 'NVNDV' },
  { team: NICE, played: 12, points: 18, form: 'DNVND' },
  { team: TOULOUSE, played: 12, points: 16, form: 'NDVND' },
  { team: BREST, played: 12, points: 15, form: 'VDNDN' },
  { team: NANTES, played: 12, points: 14, form: 'DNDVN' },
  { team: AUXERRE, played: 12, points: 13, form: 'NDNDV' },
  { team: LORIENT, played: 12, points: 12, form: 'DVNDN' },
  { team: ANGERS, played: 12, points: 11, form: 'DDNVD' },
  { team: LE_HAVRE, played: 12, points: 10, form: 'NDDDV' },
  { team: ASSE, played: 12, points: 9, form: 'DDNDD' },
  { team: METZ, played: 12, points: 6, form: 'DDDND' },
];

export interface RecentResult {
  readonly home: Team;
  readonly away: Team;
  readonly homeGoals: number;
  readonly awayGoals: number;
}

/** Le week-end dernier, dans la même fiction : alimentent le bandeau défilant et le widget scores. */
export const RECENT_RESULTS: readonly RecentResult[] = [
  { home: LENS, away: BREST, homeGoals: 2, awayGoals: 0 },
  { home: OM, away: LYON, homeGoals: 3, awayGoals: 1 },
  { home: LILLE, away: RENNES, homeGoals: 1, awayGoals: 1 },
  { home: NICE, away: PSG, homeGoals: 0, awayGoals: 2 },
  { home: ASSE, away: MONACO, homeGoals: 1, awayGoals: 2 },
  { home: NANTES, away: TOULOUSE, homeGoals: 2, awayGoals: 2 },
];
