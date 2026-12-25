import { CRASH, survivalAt } from './config';

/**
 * Tirage du point de crash.
 *
 * La loi est publique : `crash = min(Plafond, 0,99 / u)` avec u uniforme sur ]0, 1]. Cette formule
 * est exactement l'inverse de `survivalAt` dans `config.ts`, et un test vérifie que les deux se
 * rejoignent — la probabilité affichée à la table ne peut donc pas dériver de la loi réelle.
 *
 * Le plancher à 1,00 × arrive tout seul quand u dépasse 0,99 : environ 1 tour sur 100 casse avant
 * le premier centième, ce qui est la traduction de la marge, pas un caprice du moteur.
 */

export function drawCrashPoint(rng: { next(): number }): number {
  const u = Math.max(rng.next(), Number.EPSILON);
  const raw = (1 - CRASH.houseEdge) / u;
  return Math.min(CRASH.ceiling, Math.max(1, Math.floor(raw * 100) / 100));
}

/** Chance de retirer à `x` : lit la même formule que la table, dans le même fichier. */
export function chanceToReach(x: number): number {
  return survivalAt(x);
}

/**
 * Le piège de la martingale, chiffré.
 *
 * Doubler après chaque perte pour « récupérer » une mise unité suppose de tenir `steps` pertes
 * d'affilée. Comme P(perdre un tour à target) = 1 - P(crash > target), la probabilité d'enchaîner
 * est une puissance — et la mise nécessaire, une exponentielle. La fonction ne juge pas le joueur :
 * elle sort le nombre.
 */
export function martingaleRisk(
  target: number,
  steps: number,
): {
  readonly chanceOfTenLossesInARow: number;
  readonly totalStaked: number;
  readonly edgePerRound: number;
} {
  const lose = 1 - survivalAt(target);
  return {
    chanceOfTenLossesInARow: Math.round(Math.pow(lose, steps) * 100_000) / 1000,
    totalStaked: Math.round((Math.pow(2, steps) - 1) * 100) / 100,
    edgePerRound: Math.round((survivalAt(target) * target - 1) * 10_000) / 100,
  };
}

/** Repère : distribution empirique du tirage, vérifiée dans les tests. */
export function sampleDistribution(
  rounds = 100_000,
  rng?: { next(): number },
): Record<string, number> {
  const source = rng ?? { next: Math.random };
  const buckets: Record<string, number> = {
    '1.00': 0,
    '1.01 - 1.50': 0,
    '1.51 - 2.00': 0,
    '2.01 - 5.00': 0,
    '5.01 - 10.0': 0,
    '> 10': 0,
  };
  const keyFor = (point: number): string =>
    point <= 1
      ? '1.00'
      : point <= 1.5
        ? '1.01 - 1.50'
        : point <= 2
          ? '1.51 - 2.00'
          : point <= 5
            ? '2.01 - 5.00'
            : point <= 10
              ? '5.01 - 10.0'
              : '> 10';

  for (let i = 0; i < rounds; i += 1) {
    const key = keyFor(drawCrashPoint(source));
    buckets[key] = (buckets[key] ?? 0) + 1;
  }

  return Object.fromEntries(
    Object.entries(buckets).map(([key, count]) => [
      key,
      Math.round((count / rounds) * 10_000) / 100,
    ]),
  );
}
