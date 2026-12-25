import { STORAGE } from '../../config';
import { parseSaveFile, type SaveFile } from './save-file';

/**
 * Interface minimale d'un stockage clé/valeur.
 *
 * `localStorage` la satisfait naturellement ; les tests injectent une map en mémoire. On peut
 * aussi brancher un backend plus tard sans toucher au reste du core.
 */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Store neutre pour tourner en Node (tests) sans fenêtre. */
export function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

export interface PersistenceOptions {
  readonly store?: KeyValueStore | undefined;
  /** Délai de regroupement des écritures, en ms. 0 = écriture immédiate. */
  readonly debounceMs?: number;
  readonly key?: string;
}

export type LoadResult =
  | { readonly status: 'fresh'; readonly save: null }
  | { readonly status: 'restored'; readonly save: SaveFile }
  | { readonly status: 'discarded'; readonly save: null; readonly reason: string };

/**
 * Lecture/écriture du point de sauvegarde.
 *
 * Trois propriétés volontaires :
 *  1. la lecture ne lève jamais — une donnée corrompue est signalée puis ignorée ;
 *  2. l'écriture est débouncée (un blackjack enchaîne les transactions vite) ;
 *  3. le stockage est optionnel : hors navigateur, l'app fonctionne, elle ne sauvegarde juste pas.
 */
export class Persistence {
  private readonly store: KeyValueStore | undefined;
  private readonly key: string;
  private readonly debounceMs: number;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending: SaveFile | undefined;
  private failed = false;

  constructor(options: PersistenceOptions = {}) {
    this.store = options.store ?? tryDefaultStore();
    this.key = options.key ?? STORAGE.key;
    this.debounceMs = options.debounceMs ?? 400;
  }

  get available(): boolean {
    return this.store !== undefined && !this.failed;
  }

  load(): LoadResult {
    if (this.store === undefined) return { status: 'fresh', save: null };

    let rawText: string | null;
    try {
      rawText = this.store.getItem(this.key);
    } catch (error) {
      this.failed = true;
      return { status: 'discarded', save: null, reason: describe(error) };
    }
    if (rawText === null) return { status: 'fresh', save: null };

    try {
      const parsed = parseSaveFile(JSON.parse(rawText) as unknown);
      if (parsed === null) return { status: 'discarded', save: null, reason: 'schéma invalide' };
      return { status: 'restored', save: parsed };
    } catch (error) {
      return { status: 'discarded', save: null, reason: describe(error) };
    }
  }

  /** Planifie une écriture ; les appels rapprochés sont regroupés. */
  queue(save: SaveFile): void {
    this.pending = save;
    if (this.debounceMs === 0) {
      this.flush();
      return;
    }
    if (this.timer !== undefined) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.flush();
    }, this.debounceMs);
    // En navigateur, on ne laisse pas une dernière écriture partir en timer non déclaré.
    this.timer.unref?.();
  }

  flush(): void {
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    const save = this.pending;
    if (save === undefined || this.store === undefined) return;
    this.pending = undefined;

    try {
      this.store.setItem(this.key, JSON.stringify(save));
    } catch (error) {
      // Quota dépassé ou mode privé : on continue de jouer, sans persister.
      this.failed = true;
      console.warn('[Lucky Mirage] sauvegarde impossible :', error);
    }
  }

  wipe(): void {
    this.pending = undefined;
    try {
      this.store?.removeItem(this.key);
    } catch (error) {
      console.warn('[Lucky Mirage] purge impossible :', error);
    }
  }
}

function tryDefaultStore(): KeyValueStore | undefined {
  if (typeof globalThis !== 'object') return undefined;
  const candidate = (globalThis as { localStorage?: KeyValueStore }).localStorage;
  return candidate;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
