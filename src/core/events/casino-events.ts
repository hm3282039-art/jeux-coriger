import type { Transaction } from '../bank/ledger';
import type { Chips } from '../money/chips';
import type { SavePreferences } from '../storage/save-file';
import type { LevelInfo } from '../progress/level';
import type { EventMap } from './event-bus';

/** Vocabulaire sonore : la view demande une intention, le moteur audio choisit le son. */
export type SoundName =
  'chip' | 'spin' | 'reel-stop' | 'deal' | 'win' | 'big-win' | 'lose' | 'level';

/**
 * Événements transverses de l'application.
 *
 * Les tables et l'interface ne se connaissent pas : elles communiquent par ce dictionnaire.
 * Ajouter un jeu = ajouter des clés ici, sans modifier l'existant.
 */
export interface CasinoEvents extends EventMap {
  'bank:transaction': Transaction;
  'bank:balance': Chips;
  'progress:level': LevelInfo;
  'ui:toast': { message: string; tone: 'info' | 'good' | 'bad' | 'gold'; durationMs?: number };
  'ui:sound': SoundName;
  'prefs:change': SavePreferences;
  'save:written': { at: string };
}
