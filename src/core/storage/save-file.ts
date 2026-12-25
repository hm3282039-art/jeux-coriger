/**
 * Schéma du point de sauvegarde et migrations.
 *
 * Le `localStorage` est une source non fiable : n'importe quoi peut s'y trouver (schéma d'une
 * version antérieure, écriture tronquée, objet altéré à la main). On normalise donc tout ce qui
 * est lu avec {@link parseSaveFile}, qui ne fait jamais confiance aux données et retourne `null`
 * plutôt que de propager une structure invalide.
 */

import { STORAGE } from '../../config';
import type { Transaction } from '../bank/ledger';
import { chips, type Chips } from '../money/chips';
import type { PlayerStatsSnapshot } from '../stats/player-stats';

export interface SavePreferences {
  readonly sound: boolean;
  readonly reducedMotion: boolean;
}

export interface SaveWallet {
  readonly balance: Chips;
  readonly transactions: readonly Transaction[];
}

export interface SaveMeta {
  readonly createdAt: string;
  readonly lastSeenAt: string;
  readonly lastBonusAt: string | null;
  readonly refills: number;
}

export interface SaveFileV1 {
  readonly version: 1;
  readonly savedAt: string;
  readonly wallet: SaveWallet;
  readonly stats: PlayerStatsSnapshot;
  readonly meta: SaveMeta;
  readonly preferences: SavePreferences;
}

export type SaveFile = SaveFileV1;

/** Migrations à venir : ajouter `migrateV1toV2` et l'aligner dans `upgrade`. */
type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

const migrations: Record<number, Migration> = {};

export function createEmptySave(startingBalance: Chips): SaveFileV1 {
  const now = new Date().toISOString();
  return {
    version: STORAGE.schemaVersion,
    savedAt: now,
    wallet: { balance: startingBalance, transactions: [] },
    stats: {
      wagered: chips(0),
      paid: chips(0),
      rtp: 0,
      rounds: 0,
      wins: 0,
      biggestWin: chips(0),
      byGame: {},
    },
    meta: { createdAt: now, lastSeenAt: now, lastBonusAt: null, refills: 0 },
    preferences: { sound: true, reducedMotion: false },
  };
}

/**
 * Valide et migre un contenu inconnu issu du stockage.
 * Retourne `null` si les données sont irrécupérables : l'appelant repart alors d'une partie neuve.
 */
export function parseSaveFile(raw: unknown): SaveFile | null {
  if (!isRecord(raw)) return null;

  const version = asVersion(raw['version']);
  if (version === null) return null;

  let document: Record<string, unknown> = raw;
  for (let from = version; from < STORAGE.schemaVersion; from += 1) {
    const migrate = migrations[from];
    if (migrate === undefined) return null; // Pas de chemin de migration : on repart de zéro.
    document = migrate(document);
  }

  const balance = asChips(
    document['wallet'] instanceof Object ? readPath(document, ['wallet', 'balance']) : null,
  );
  const rounds = asCount(readPath(document, ['stats', 'rounds']));
  if (balance === null || rounds === null) return null;

  return {
    version: STORAGE.schemaVersion,
    savedAt: asIsoString(document['savedAt']) ?? new Date().toISOString(),
    wallet: {
      balance,
      transactions: asTransactions(readPath(document, ['wallet', 'transactions'])),
    },
    stats: {
      wagered: asChips(readPath(document, ['stats', 'wagered'])) ?? chips(0),
      paid: asChips(readPath(document, ['stats', 'paid'])) ?? chips(0),
      rtp: 0, // recalculé depuis wagered/paid : jamais lu du stockage
      rounds,
      wins: asCount(readPath(document, ['stats', 'wins'])) ?? 0,
      biggestWin: asChips(readPath(document, ['stats', 'biggestWin'])) ?? chips(0),
      byGame: asByGame(readPath(document, ['stats', 'byGame'])),
    },
    meta: {
      createdAt: asIsoString(readPath(document, ['meta', 'createdAt'])) ?? new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
      lastBonusAt: asIsoString(readPath(document, ['meta', 'lastBonusAt'])),
      refills: asCount(readPath(document, ['meta', 'refills'])) ?? 0,
    },
    preferences: {
      sound: asBoolean(readPath(document, ['preferences', 'sound'])) ?? true,
      reducedMotion: asBoolean(readPath(document, ['preferences', 'reducedMotion'])) ?? false,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Petits validateurs                                                  */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readPath(source: unknown, path: readonly string[]): unknown {
  let cursor = source;
  for (const key of path) {
    if (!isRecord(cursor)) return null;
    cursor = cursor[key];
  }
  return cursor;
}

function asVersion(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : null;
}

function asChips(value: unknown): Chips | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return null;
  return chips(value);
}

function asCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

function asBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function asIsoString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

function asTransactions(value: unknown): Transaction[] {
  if (!Array.isArray(value)) return [];
  const out: Transaction[] = [];
  for (const candidate of value) {
    if (!isRecord(candidate)) continue;
    const amount = asChips(candidate['amount']);
    const balanceAfter = asChips(candidate['balanceAfter']);
    const kind = candidate['kind'];
    if (amount === null || balanceAfter === null || typeof kind !== 'string') continue;
    if (!['grant', 'bonus', 'bet', 'payout', 'refill'].includes(kind)) continue;
    out.push({
      id: typeof candidate['id'] === 'string' ? candidate['id'] : `tx-restored-${out.length}`,
      at: asIsoString(candidate['at']) ?? new Date().toISOString(),
      kind: kind as Transaction['kind'],
      amount,
      balanceAfter,
      gameId: typeof candidate['gameId'] === 'string' ? candidate['gameId'] : null,
      label: typeof candidate['label'] === 'string' ? candidate['label'] : '',
      system: asBoolean(candidate['system']) ?? false,
    });
  }
  return out;
}

function asByGame(value: unknown): PlayerStatsSnapshot['byGame'] {
  if (!isRecord(value)) return {};
  const out: PlayerStatsSnapshot['byGame'] = {};
  for (const [gameId, entry] of Object.entries(value)) {
    if (!isRecord(entry)) continue;
    const rounds = asCount(entry['rounds']);
    const wagered = asChips(entry['wagered']);
    const paid = asChips(entry['paid']);
    if (rounds === null || wagered === null || paid === null) continue;
    const wins = asCount(entry['wins']) ?? 0;
    out[gameId] = { rounds, wagered, paid, wins };
  }
  return out;
}
