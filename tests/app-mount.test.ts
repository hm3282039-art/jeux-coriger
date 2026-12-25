// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/ui/app';
import { chips } from '../src/core/money/chips';

/**
 * Montage complet de l'application : en-tête, routage par hash, tables, réglages.
 * C'est le test qui prouve que le bundle servi par `npm run dev` affiche quelque chose.
 */

function boot(): { root: HTMLElement; app: App } {
  document.body.replaceChildren();
  window.location.hash = '';
  const root = document.createElement('div');
  document.body.appendChild(root);
  const app = new App(root);
  app.start();
  return { root, app };
}

function goto(hash: string): void {
  window.location.hash = hash;
  window.dispatchEvent(new Event('hashchange'));
}

beforeEach(() => {
  localStorage.clear();
});

describe('application', () => {
  it('affiche l’en-tête, la navigation et le hall', () => {
    const { root, app } = boot();

    expect(root.querySelector('.topbar')).not.toBeNull();
    expect(root.querySelector('.brand__name')?.textContent).toBe('Lucky Mirage');
    // Hall + sept tables : le menu suit le catalogue, et le test le vérifie.
    expect(root.querySelectorAll('.nav__link')).toHaveLength(
      1 + app.devtools.catalog.entries.length,
    );
    expect(app.devtools.catalog.entries.map((entry) => entry.kind)).toEqual([
      'slots',
      'blackjack',
      'roulette',
      'video-poker',
      'mines',
      'crash',
      'betting',
    ]);
    expect(root.querySelector('.lobby')).not.toBeNull();
    expect(root.querySelector('.hud__amount')?.textContent).toBe('1\u00a0000');
    expect(root.querySelector('.foot__line')?.textContent).toContain('Aucun argent réel');
    const badges = [...root.querySelectorAll('.pill--gold')].map((node) => node.textContent);
    expect(badges).toContain('Aucun achat');
    expect(badges).toContain('Aucune inscription');

    app.destroy();
  });

  it('change de table via l’URL', () => {
    const { root, app } = boot();

    goto('#/slots');
    expect(root.querySelector('.table--slots')).not.toBeNull();
    expect(root.querySelector('.lobby')).toBeNull();

    goto('#/blackjack');
    expect(root.querySelector('.table--blackjack')).not.toBeNull();
    expect(root.querySelectorAll('.nav__link.is-current')).toHaveLength(1);

    goto('#/inconnu');
    expect(root.querySelector('.lobby')).not.toBeNull(); // route inconnue -> hall

    app.destroy();
  });

  it('joue un tour complet depuis la machine et met le HUD à jour', () => {
    vi.useFakeTimers();
    const { root, app } = boot();
    const session = app.devtools.session;

    goto('#/slots');
    const start = Number(session.balance);
    root.querySelector<HTMLButtonElement>('.btn--spin')?.click();
    vi.advanceTimersByTime(2_000);

    expect(Number(session.balance)).not.toBe(start);
    expect(root.querySelector('.banner__title')?.textContent).toBeTruthy();
    expect(root.querySelector('.reels__live')?.textContent).toContain('Arrêt :');

    app.destroy();
    vi.useRealTimers();
  });

  it('solde une main de blackjack avant de quitter la table', () => {
    const { root, app } = boot();
    const session = app.devtools.session;
    const blackjack = app.devtools.catalog.find('blackjack');
    if (blackjack?.kind !== 'blackjack') throw new Error('table absente');

    goto('#/blackjack');
    root.querySelector<HTMLButtonElement>('.btn--deal')?.click();
    expect(blackjack.controller.inRound).toBe(true);

    goto('#/'); // le joueur change d'écran en pleine main
    expect(blackjack.controller.inRound).toBe(false);
    expect(blackjack.controller.view.phase).toBe('payout');
    expect(Number(session.balance)).toBeGreaterThanOrEqual(0);

    app.destroy();
  });

  it('persiste la partie et la retrouve', () => {
    const { app } = boot();
    const session = app.devtools.session;
    const ticket = session.openRound('slots', chips(120), 'Mise test');
    session.closeRound(ticket, chips(0), 'Perdu');
    const expected = Number(session.balance);
    app.destroy();

    const second = boot();
    expect(Number(second.app.devtools.session.balance)).toBe(expected);

    second.app.destroy();
    app.destroy();
  });

  it('propose le renflouage quand la cagnotte ne couvre plus la mise minimale', () => {
    const { app } = boot();
    const session = app.devtools.session;

    const ticket = session.openRound('slots', chips(1_000), 'Tout perdre');
    session.closeRound(ticket, chips(0), 'Perdu');

    const dialog = document.querySelector('dialog.modal[aria-label="Cagnotte vide"]');
    expect(dialog?.hasAttribute('open')).toBe(true);

    const buttons = [...(dialog?.querySelectorAll('button') ?? [])];
    const refill = buttons.find((node) => node.textContent?.includes('Renflouer'));
    refill?.click();
    expect(Number(session.balance)).toBe(500);

    app.destroy();
  });
});
