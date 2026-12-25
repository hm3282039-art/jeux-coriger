/**
 * Aides DOM.
 *
 * Pas de framework : une vue Lucky Mirage est une fonction qui renvoie un nœud, avec un `sync()`
 * et un `destroy()`. Ces quelques utilitaires suffisent, gardent le code lisible et évitent
 * toute dépendance externe.
 *
 * `innerHTML` n'est jamais utilisé : tout passe par `textContent`, donc aucune chaîne issue de
 * l'utilisateur (ou d'une sauvegarde altérée) ne peut être injectée comme balise.
 */

export type MaybeClass = string | false | null | undefined;
export type Unsubscribe = () => void;

type EventFor<K extends string> = K extends keyof HTMLElementEventMap
  ? HTMLElementEventMap[K]
  : Event;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  ...classes: MaybeClass[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  const names = classes.filter(
    (name): name is string => typeof name === 'string' && name.length > 0,
  );
  if (names.length > 0) node.className = names.join(' ');
  return node;
}

export function div(...classes: MaybeClass[]): HTMLDivElement {
  return el('div', ...classes);
}

/** Div contenant immédiatement des enfants (évite un `append` détourné). */
export function box(className: MaybeClass, ...children: readonly Node[]): HTMLDivElement {
  const node = el('div', className);
  return append(node, ...children) as HTMLDivElement;
}

/** Élément quelconque avec enfants, en une expression. */
export function wrap<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: MaybeClass,
  ...children: readonly Node[]
): HTMLElementTagNameMap[K] {
  const node = el(tag, className);
  return append(node, ...children) as HTMLElementTagNameMap[K];
}

export function span(...classes: MaybeClass[]): HTMLSpanElement {
  return el('span', ...classes);
}

export function text(value: string, className?: MaybeClass): HTMLSpanElement {
  const node = span(className);
  node.textContent = value;
  return node;
}

export function button(label: string, className: string): HTMLButtonElement {
  const node = el('button', 'btn', className);
  node.type = 'button';
  node.textContent = label;
  return node;
}

export function append(parent: Node, ...children: readonly Node[]): Node {
  for (const child of children) parent.appendChild(child);
  return parent;
}

/** Écouteur nettoyable. Le cast est sûr : `type` et le handler partagent le même `K`. */
export function on<K extends string>(
  node: EventTarget,
  type: K,
  handler: (event: EventFor<K>) => void,
  options?: AddEventListenerOptions,
): Unsubscribe {
  const listener = handler as (event: Event) => void;
  node.addEventListener(type, listener, options);
  return () => node.removeEventListener(type, listener, options);
}

export function clear(node: HTMLElement): void {
  node.replaceChildren();
}

export function show(node: HTMLElement, visible: boolean): void {
  node.hidden = !visible;
}

export function setEnabled(node: HTMLButtonElement, enabled: boolean): void {
  node.disabled = !enabled;
}

export function toggleClass(node: HTMLElement, className: string, active: boolean): void {
  node.classList.toggle(className, active);
}

/** Regroupe des `Unsubscribe` en un seul `destroy()`. */
export function disposer(...unsubscribes: readonly Unsubscribe[]): Unsubscribe {
  return () => {
    for (const stop of unsubscribes) stop();
  };
}
