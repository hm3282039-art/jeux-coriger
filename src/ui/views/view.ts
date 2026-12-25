/** Contrat d'un écran monté dans la scène. */
export interface View {
  readonly node: HTMLElement;
  /** Appelé quand le solde change hors d'un tour (bonus, renflouage, reset). */
  refreshFromOutside?(): void;
  /** Raccourcis clavier : retourne true si la touche a été consommée. */
  handleKey?(key: string): boolean;
  destroy(): void;
}
