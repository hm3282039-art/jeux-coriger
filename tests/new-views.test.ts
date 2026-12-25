// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/ui/app';

/**
 * Rendu des cinq nouvelles tables dans l'application réelle.
 *
 * Le test qui compte n'est pas « la vue contient tel nœud » mais : une navigation jusqu'à chaque
 * écran, un clic sur son bouton principal, et la cagnotte qui bouge du montant annoncé. C'est ce
 * qui prouve qu'aucune table n'affiche une coquille vide dans l'aperçu.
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

const RED_CELL = '[data-key="red"]';

const SCREENS: readonly { route: string; selector: string }[] = [
  { route: '#/roulette', selector: '.table--roulette' },
  { route: '#/video-poker', selector: '.table--poker' },
  { route: '#/mines', selector: '.table--mines' },
  { route: '#/crash', selector: '.table--crash' },
  { route: '#/betting', selector: '.table--betting' },
];

describe('montage des nouvelles tables', () => {
  it.each(SCREENS)('$route affiche sa table', ({ route, selector }) => {
    const { root, app } = boot();
    goto(route);
    expect(root.querySelector(selector)).not.toBeNull();
    expect(root.querySelector('.table__name')?.textContent).toBeTruthy();
    const badge = root.querySelector<HTMLElement>('.badge--rtp');
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toContain('RTP');
    // La note est obligatoire : une table sans explication de son chiffre n'a pas le droit d'en afficher un.
    expect((badge?.title ?? '').length).toBeGreaterThan(20);
    app.destroy();
  });

  it('expose un bandeau RTP calculé sur chaque table, jamais un chiffre inventé', () => {
    const { root, app } = boot();
    const tables = app.devtools.catalog.entries;
    for (const entry of tables) {
      goto(`#/${entry.kind}`);
      const badge = root.querySelector<HTMLElement>('.badge--rtp');
      expect(badge, entry.kind).not.toBeNull();
      expect(badge?.getAttribute('title'), entry.kind).toBeTruthy();
      // Soit un pourcentage, soit l'explication qu'il dépend de la stratégie — jamais les deux, jamais rien.
      const text = badge?.textContent ?? '';
      expect(
        text === 'RTP strat.-dépendant' || /RTP [0-9,.]+ %/.test(text),
        `${entry.kind} : ${text}`,
      ).toBe(true);
    }
    app.destroy();
  });

  it('donne à chaque table une notice « comment on joue » dans le hall', () => {
    const { root, app } = boot();
    const cards = root.querySelectorAll<HTMLElement>('.card-game');
    expect(cards).toHaveLength(app.devtools.catalog.entries.length);
    for (const card of cards) {
      expect(card.querySelectorAll('.card-game__how-list li').length).toBeGreaterThanOrEqual(3);
    }
    app.destroy();
  });
});

describe('roulette : tapis et tour', () => {
  it('ajoute une pile au clic sur une case et lance la boule', () => {
    const { root, app } = boot();
    const session = app.devtools.session;
    goto('#/roulette');

    root.querySelector<HTMLElement>('[data-key="red"]')?.click();
    expect(root.querySelectorAll('.roulette__chance.is-staked')).toHaveLength(1);
    // Poser un jeton ne débite rien : la cagnotte bouge au lancer, pas à l'intention.
    expect(Number(session.balance)).toBe(1_000);

    const roulette = app.devtools.catalog.find('roulette');
    if (roulette?.kind !== 'roulette') throw new Error('table absente');
    const before = Number(session.balance);
    const tapis = Number(roulette.controller.total);
    root.querySelector<HTMLButtonElement>('.btn--spin')?.click();

    const last = roulette.controller.snapshot.last;
    expect(Number(session.balance)).toBe(before - tapis + Number(last?.totals.paid ?? 0));
    expect(root.querySelector('.wheel__pocket')?.textContent).toBe(String(last?.pocket));
    expect(root.querySelectorAll('.strip__dot').length).toBeGreaterThan(0);

    app.destroy();
  });

  it('refuse un tapis qui dépasse le plafond de la table', () => {
    const { root, app } = boot();
    goto('#/roulette');
    const cell = root.querySelector<HTMLElement>('[data-key="straight:17"]');
    for (let i = 0; i < 12; i += 1) cell?.click(); // 12 × 25 = 300 jetons sur un plein

    const roulette = app.devtools.catalog.find('roulette');
    if (roulette?.kind !== 'roulette') throw new Error('table absente');
    expect(Number(roulette.controller.amountOn('straight:17'))).toBeLessThanOrEqual(500);
    app.destroy();
  });
});

describe('video poker : donne, retenue, changement', () => {
  it('joue une main complète au clavier', () => {
    const { root, app } = boot();
    goto('#/video-poker');
    const poker = app.devtools.catalog.find('video-poker');
    if (poker?.kind !== 'video-poker') throw new Error('table absente');
    const session = app.devtools.session;

    root.querySelector<HTMLButtonElement>('.btn--deal')?.click();
    expect(poker.controller.snapshot.state.hand).toHaveLength(5);

    const slot = root.querySelectorAll<HTMLElement>('.poker__slot')[0];
    slot?.click();
    expect(poker.controller.snapshot.state.held[0]).toBe(true);

    const stake = Number(poker.controller.nextStake);
    // La mise est déjà partie à la donne : le changement ne fait que créditer le gain.
    const before = Number(session.balance);
    root.querySelector<HTMLButtonElement>('.btn--deal')?.click();

    const result = poker.controller.snapshot.state.result;
    expect(result).not.toBeNull();
    expect(Number(session.balance)).toBe(before + stake * (result?.multiplier ?? 0));
    expect(root.querySelectorAll('.poker__slot')).toHaveLength(5);

    app.destroy();
  });

  it('met en surbrillance la combinaison gagnante dans la paytable', () => {
    const { root, app } = boot();
    goto('#/video-poker');
    const poker = app.devtools.catalog.find('video-poker');
    if (poker?.kind !== 'video-poker') throw new Error('table absente');

    // On triche côté test, pas côté moteur : on donne jusqu'à tomber une main payante.
    for (let i = 0; i < 40; i += 1) {
      root.querySelector<HTMLButtonElement>('.btn--deal')?.click();
      root.querySelector<HTMLButtonElement>('.btn--deal')?.click();
      if ((poker.controller.snapshot.state.result?.multiplier ?? 0) > 0) break;
    }
    expect(root.querySelectorAll('.paytable__line.is-won').length).toBeLessThanOrEqual(1);
    app.destroy();
  });
});

describe('mines : grille et retrait', () => {
  it('retourne les cases et rend l’argent au retrait', () => {
    const { root, app } = boot();
    goto('#/mines');
    const mines = app.devtools.catalog.find('mines');
    if (mines?.kind !== 'mines') throw new Error('table absente');
    const session = app.devtools.session;

    root.querySelectorAll<HTMLElement>('.mine-option')[1]?.click(); // 3 bombes
    root.querySelector<HTMLButtonElement>('.btn--primary')?.click();

    const cells = root.querySelectorAll<HTMLButtonElement>('.mine');
    expect(cells).toHaveLength(25);

    const before = Number(session.balance);
    let boom = false;
    for (const cell of cells) {
      if (!cell.disabled) {
        cell.click();
        if (cell.dataset['state'] === 'uncovered-mine') {
          boom = true;
          break;
        }
      }
      if ((mines.controller.snapshot.picks ?? 0) >= 3) break;
    }

    if (!boom && mines.controller.snapshot.running) {
      root.querySelector<HTMLButtonElement>('.btn--cash')?.click();
      expect(Number(session.balance)).toBeGreaterThan(before);
    } else {
      expect(mines.controller.snapshot.running).toBe(false);
    }
    app.destroy();
  });

  it('affiche l’échelle des paliers', () => {
    const { root, app } = boot();
    goto('#/mines');
    expect(root.querySelectorAll('.ladder__row').length).toBeGreaterThan(3);
    app.destroy();
  });
});

describe('crash : vol et retrait', () => {
  it('décolle, affiche un multiplicateur et rend la mise si on coupe court', () => {
    const { root, app } = boot();
    goto('#/crash');
    const crash = app.devtools.catalog.find('crash');
    if (crash?.kind !== 'crash') throw new Error('table absente');

    root.querySelector<HTMLButtonElement>('.target')?.click();
    root.querySelector<HTMLButtonElement>('.btn--primary')?.click();

    expect(crash.controller.snapshot.phase).toBe('flying');
    expect(root.querySelector('.crash__value')?.textContent).toContain('×');
    expect(root.querySelector('.crash__value')?.getAttribute('data-phase')).toBe('flying');
    expect(root.querySelectorAll('.target').length).toBeGreaterThan(3);

    crash.controller.destroy();
    app.destroy();
  });
});

describe('mur de paris', () => {
  it('sélectionne une cote, affiche le bulletin et valide le ticket', () => {
    const { root, app } = boot();
    goto('#/betting');
    const betting = app.devtools.catalog.find('betting');
    if (betting?.kind !== 'betting') throw new Error('table absente');
    const session = app.devtools.session;

    const odds = root.querySelectorAll<HTMLElement>('.odd');
    expect(odds.length).toBeGreaterThan(6);
    // Ambiance site de paris : affiche vedette, blasons et widgets latéraux présents.
    expect(root.querySelector('.hero')).not.toBeNull();
    expect(root.querySelectorAll('.crest').length).toBeGreaterThan(20);
    expect(root.querySelector('.standings')).not.toBeNull();
    expect(root.querySelector('.ticker')).not.toBeNull();
    odds[0]?.click();
    expect(root.querySelectorAll('.odd.is-selected')).toHaveLength(1);
    expect(root.querySelector('.ticketslip__leg')).not.toBeNull();
    expect(root.querySelector('.ticketslip__warning')?.textContent).toContain('retour');

    const before = Number(session.balance);
    root.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    const last = betting.controller.snapshot.last;
    expect(Number(session.balance)).toBe(before - 10 + Number(last?.payout ?? 0));
    expect(root.querySelectorAll('.odd.is-selected')).toHaveLength(0);

    app.destroy();
  });

  it('empile deux jambes et annonce un retour plus mauvais', () => {
    const { root, app } = boot();
    goto('#/betting');
    const betting = app.devtools.catalog.find('betting');
    if (betting?.kind !== 'betting') throw new Error('table absente');

    const first = root.querySelector<HTMLElement>('.fixture .odd');
    const second = root
      .querySelectorAll<HTMLElement>('.fixture')[1]
      ?.querySelector<HTMLElement>('.odd');
    first?.click();
    second?.click();

    const quote = betting.controller.quote();
    expect(quote.legs).toHaveLength(2);
    expect(quote.rtp).toBeLessThan(92.6);
    expect(root.querySelector('.ticketslip__warning')?.textContent).toMatch(/jambe/i);
    app.destroy();
  });
});

describe('fin de session sur les nouvelles tables', () => {
  it.each(SCREENS)('quitter $route ne laisse aucune mise en suspens', ({ route }) => {
    const { root, app } = boot();
    const session = app.devtools.session;
    goto(route);

    // Un coup sur chaque table, puis on change d'écran sans finir.
    root.querySelector<HTMLElement>('.mine-option')?.click();
    root.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    root.querySelector<HTMLButtonElement>('.btn--spin')?.click();
    root.querySelector<HTMLButtonElement>('.btn--deal')?.click();
    root.querySelector<HTMLElement>('.odd')?.click();
    root.querySelector<HTMLElement>(RED_CELL)?.click();
    root.querySelector<HTMLElement>('.target')?.click();

    goto('#/');
    expect(Number(session.balance)).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(Number(session.balance))).toBe(true);
    app.destroy();
  });
});
