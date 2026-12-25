import { createSeededRng } from '../../core/rng/random-source';
import { HANDS, PAYTABLE, type HandName } from './config';
import { deal, draw, newShoe } from './engine';
import { suggestHold } from './strategy';

/**
 * Mesure du retour de la table.
 *
 * Le video poker est le jeu du casino dont le retour dépend entièrement du joueur : la même table
 * rend 99,54 % à un joueur qui connaît les tableaux et 91 % à quelqu'un qui garde ses paires par
 * réflexe. Aucun chiffre affiché ici n'est donc « le RTP de la table » : nous jouons un grand
 * nombre de mains avec la stratégie de `suggestHold`, et nous rapportons ce que nous avons mesuré,
 * avec sa marge d'erreur.
 */

export interface SimulationResult {
  readonly hands: number;
  readonly wagered: number;
  readonly returned: number;
  readonly rtp: number;
  readonly standardError: number;
  readonly hitRate: number;
  readonly frequencies: Readonly<Record<HandName, number>>;
}

export function simulate(rounds = 30_000, seed = 20_260_101): SimulationResult {
  const rng = createSeededRng(seed);
  let wagered = 0;
  let returned = 0;
  let hits = 0;
  let squareSum = 0;

  const frequencies = Object.fromEntries(
    (Object.keys(PAYTABLE) as HandName[]).map((name) => [name, 0]),
  ) as Record<HandName, number>;

  for (let i = 0; i < rounds; i += 1) {
    const shoe = newShoe(rng);
    const dealt = deal(shoe);
    const held = suggestHold(dealt.state.hand);
    const played = draw({ ...dealt.state, held });
    const multiplier = played.state.result?.multiplier ?? 0;

    wagered += 1;
    returned += multiplier;
    if (multiplier > 0) hits += 1;
    squareSum += multiplier * multiplier;
    if (played.state.result !== null) frequencies[played.state.result.name] += 1;
  }

  const mean = returned / wagered;
  const variance = squareSum / wagered - mean * mean;
  const standardError = Math.sqrt(variance / wagered) * 100;

  return {
    hands: rounds,
    wagered,
    returned,
    rtp: Math.round(mean * 10_000) / 100,
    standardError: Math.round(standardError * 100) / 100,
    hitRate: Math.round((hits / wagered) * 10_000) / 100,
    frequencies: Object.fromEntries(
      Object.entries(frequencies).map(([name, count]) => [
        name,
        Math.round((count / rounds) * 100_000) / 100_000,
      ]),
    ) as Readonly<Record<HandName, number>>,
  };
}

/**
 * Deux graines de quinze mille mains : le résultat agrégé est reproductible, mais il reste un
 * échantillon. L'erreur-type est calculée depuis la dispersion réelle des multiplicateurs.
 */
const SEEDS = [20_260_101, 7_777] as const;

let cached: SimulationResult | null = null;

/** La mesure est-elle déjà calculée ? Permet à la vue d'afficher « en cours » sans bloquer. */
export function measurementReady(): boolean {
  return cached !== null;
}

/**
 * Mesure unique par exécution, et paresseuse : elle est déclenchée à l'ouverture de la table, jamais
 * à la construction du catalogue. Trente mille mains coûtent une fraction de seconde ; quatre-vingt-
 * dix mille en coûtaient assez pour geler l'affichage. L'erreur-type affichée avec le chiffre dit ce
 * que l'échantillon autorise comme précision.
 */
export function measuredResult(): SimulationResult {
  if (cached !== null) return cached;

  const runs = SEEDS.map((seed) => simulate(15_000, seed));
  const hands = runs.reduce((sum, run) => sum + run.hands, 0);
  const returned = runs.reduce((sum, run) => sum + run.returned, 0);
  const wagered = runs.reduce((sum, run) => sum + run.wagered, 0);
  const hits = runs.reduce((sum, run) => sum + (run.hitRate / 100) * run.hands, 0);
  const frequencies = Object.fromEntries(
    (Object.keys(runs[0]?.frequencies ?? {}) as (keyof SimulationResult['frequencies'])[]).map(
      (key) => [
        key,
        runs.reduce((sum, run) => sum + (run.frequencies[key] ?? 0) * run.hands, 0) / hands,
      ],
    ),
  ) as SimulationResult['frequencies'];

  const mean = returned / wagered;
  let secondMoment = 0;
  for (const name of HANDS) {
    const share = frequencies[name] ?? 0;
    secondMoment += share * PAYTABLE[name] * PAYTABLE[name];
  }
  const variance = Math.max(0, secondMoment - mean * mean);
  const pooledStandardError = Math.sqrt(variance / hands) * 100;

  cached = {
    hands,
    wagered,
    returned,
    rtp: Math.round(mean * 10_000) / 100,
    standardError: Math.round(pooledStandardError * 100) / 100,
    hitRate: Math.round((hits / hands) * 10_000) / 100,
    frequencies,
  };
  return cached;
}
