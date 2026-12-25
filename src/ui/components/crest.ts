import { append, span } from '../dom';

/**
 * Blason d'équipe, dessiné en CSS pur (aucune image, aucun logo officiel).
 *
 * Les logos des clubs sont protégés : on ne les copie pas. On recrée des écussons fidèles en
 * couleurs et en initiales — bandes verticales, horizontales, diagonales ou centrales selon le
 * club — cousus sur une forme de bouclier en `clip-path`. Le motif et les couleurs arrivent en
 * variables CSS depuis les données du club (`games/betting/fixtures.ts`), donc changer une couleur
 * là-bas change le blason partout.
 */
export interface CrestSpec {
  /** Initiales cousues sur le bouclier (« PSG », « OM »…). */
  readonly initials: string;
  readonly primary: string;
  readonly secondary: string;
  readonly textColor: string;
  /** Nom du motif CSS (`data-pattern`). */
  readonly pattern: string;
}

/** Un bouclier aux couleurs d'un club. `className` ajuste la taille (`crest--sm`, `crest--lg`). */
export function teamCrest(spec: CrestSpec, className?: string): HTMLSpanElement {
  const crest = span('crest', className);
  crest.dataset['pattern'] = spec.pattern;
  crest.style.setProperty('--crest-a', spec.primary);
  crest.style.setProperty('--crest-b', spec.secondary);
  crest.style.setProperty('--crest-text', spec.textColor);
  if (spec.initials.length > 3) crest.classList.add('crest--long');
  crest.setAttribute('aria-hidden', 'true');

  const letters = span('crest__letters');
  letters.textContent = spec.initials;
  append(crest, letters);
  return crest;
}
