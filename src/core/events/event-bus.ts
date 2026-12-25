/**
 * Bus d'événements typé.
 *
 * Motif d'architecture : un moteur de jeu ne parle JAMAIS au DOM, et la DOM ne parle jamais
 * au moteur. Chacun publie/écoute des événements ici, ce qui rend les moteurs testables dans
 * Node et l'interface remplaçable sans toucher aux règles.
 */

/** Carte `nom d'événement -> charge utile`. Un module d'extension ajoute ses propres clés. */
export type EventMap = Record<string, unknown>;

/** Fonction de désabonnement idempotente. */
export type Unsubscribe = () => void;

export type Listener<P> = (payload: P) => void;

export class EventBus<T extends EventMap> {
  private readonly listeners = new Map<keyof T, Set<Listener<never>>>();

  /** S'abonne à un événement. Retourne la fonction de désabonnement. */
  on<K extends keyof T>(event: K, listener: Listener<T[K]>): Unsubscribe {
    let bucket = this.listeners.get(event);
    if (bucket === undefined) {
      bucket = new Set<Listener<never>>();
      this.listeners.set(event, bucket);
    }
    bucket.add(listener);

    return () => {
      bucket?.delete(listener);
    };
  }

  /** S'abonne une seule fois. */
  once<K extends keyof T>(event: K, listener: Listener<T[K]>): Unsubscribe {
    const off = this.on(event, (payload) => {
      off();
      listener(payload);
    });
    return off;
  }

  emit<K extends keyof T>(event: K, payload: T[K]): void {
    const bucket = this.listeners.get(event);
    if (bucket === undefined) return;
    // Copie : un listener qui se désabonne pendant la diffusion ne doit pas sauter un voisin.
    for (const listener of [...bucket]) {
      (listener as Listener<T[K]>)(payload);
    }
  }

  /** Nombre d'abonnés actuels, toutes catégories confondues (contrôle mémoire en test). */
  get listenerCount(): number {
    let total = 0;
    for (const bucket of this.listeners.values()) total += bucket.size;
    return total;
  }

  clear(): void {
    this.listeners.clear();
  }
}
