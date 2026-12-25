import { formatChips, type Chips } from '../../core/money/chips';
import { append, div, el, text } from '../dom';

export interface StatCell {
  readonly label: string;
  readonly value: string;
  readonly hint?: string | undefined;
}

/**
 * Grille de statistiques, réutilisée par le lobby et les tables.
 * Une seule implémentation pour tous les chiffres affichés : impossible d'avoir deux styles selon
 * l'écran.
 */
export function statGrid(cells: readonly StatCell[], className = 'stats'): HTMLElement {
  const grid = div(className);
  for (const cell of cells) {
    const card = div('stat');
    const value = el('strong', 'stat__value');
    value.textContent = cell.value;
    card.appendChild(value);
    card.appendChild(text(cell.label, 'stat__label'));
    if (cell.hint !== undefined && cell.hint.length > 0)
      card.appendChild(text(cell.hint, 'stat__hint'));
    grid.appendChild(card);
  }
  return grid;
}

export type Tone = 'info' | 'good' | 'bad' | 'gold';

/** Bandeau de résultat d'un tour. */
export function resultBanner(tone: Tone = 'info', title = ''): HTMLElement {
  const banner = div('banner', `banner--${tone}`);
  banner.appendChild(text(title, 'banner__title'));
  return banner;
}

/** Réécriture complète du bandeau, sans recréer le nœud (l'animation reste liée au nœud). */
export function paintBanner(
  banner: HTMLElement,
  title: string,
  details: readonly string[],
  tone: Tone,
): void {
  banner.className = `banner banner--${tone}`;
  banner.replaceChildren();
  banner.appendChild(text(title, 'banner__title'));

  if (details.length > 0) {
    const list = el('ul', 'banner__details');
    for (const detail of details) {
      const item = el('li');
      item.textContent = detail;
      list.appendChild(item);
    }
    banner.appendChild(list);
  }
}

/** Badge de retour joueur : la table assume son chiffre, ou explique pourquoi elle ne l'a pas. */
export function rtpBadge(rtp: number | null, note: string): HTMLElement {
  const badge = div('badge', 'badge--rtp');
  badge.title = note;
  const value = el('strong', 'badge__value');
  value.textContent =
    rtp === null ? 'RTP strat.-dépendant' : `RTP ${rtp.toLocaleString('fr-FR')} %`;
  append(badge, value);
  return badge;
}

/** Zone de mise : pile de jetons + total lisible. */
export function betSpot(stake: Chips, stack: HTMLElement): HTMLElement {
  const spot = div('betspot');
  spot.appendChild(stack);
  const label = text(`${formatChips(stake)} jetons misés`, 'betspot__label');
  spot.appendChild(label);
  return spot;
}
