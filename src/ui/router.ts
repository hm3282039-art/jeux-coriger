import type { GameKind } from '../games/catalog';

/**
 * Routeur par hash.
 *
 * Pas d'API History : un hash marche en file://, derrière n'importe quel proxy, et sans serveur de
 * réécriture. Le jeu n'a aucune URL à partager, donc la complexité du History API n'apporte rien.
 */

export type Screen = 'lobby' | GameKind;

/**
 * La liste des écrans vient des kinds du catalogue. Oublier d'y penser est une erreur de
 * compilation : `SCREEN_LABELS` est un `Record<Screen, string>` complet.
 */
const SCREENS: readonly Screen[] = [
  'lobby',
  'slots',
  'blackjack',
  'roulette',
  'video-poker',
  'mines',
  'crash',
  'betting',
];
const PREFIX = '#/';
const DEFAULT_SCREEN: Screen = 'lobby';

function isScreen(value: string): value is Screen {
  return (SCREENS as readonly string[]).includes(value);
}

export function currentScreen(): Screen {
  const raw = window.location.hash.replace(PREFIX, '').trim();
  return isScreen(raw) ? raw : DEFAULT_SCREEN;
}

export function goTo(screen: Screen): void {
  const target = screen === DEFAULT_SCREEN ? `${PREFIX}` : `${PREFIX}${screen}`;
  if (window.location.hash === target) return;
  window.location.hash = target;
}

export function onScreenChange(handler: (screen: Screen) => void): () => void {
  const listen = (): void => handler(currentScreen());
  window.addEventListener('hashchange', listen);
  return () => window.removeEventListener('hashchange', listen);
}

/** Libellés de navigation, dans l'ordre des écrans. */
export const SCREEN_LABELS: Record<Screen, string> = {
  lobby: 'Hall',
  slots: 'Mirage Reels',
  blackjack: 'Table Noire',
  roulette: 'La Roue',
  'video-poker': 'Comptoir Poker',
  mines: 'Mines',
  crash: 'Aviateur',
  betting: 'Le Mur',
};
