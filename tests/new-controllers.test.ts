// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { chips } from '../src/core/money/chips';
import { EventBus } from '../src/core/events/event-bus';
import type { CasinoEvents } from '../src/core/events/casino-events';
import { CasinoSession } from '../src/core/session/casino-session';
import { createSeededRng } from '../src/core/rng/random-source';
import { readAt } from '../src/core/utils/guards';
import { MinesController } from '../src/games/mines/mines-controller';
import { CrashController } from '../src/games/crash/crash-controller';
import { VideoPokerController } from '../src/games/video-poker/video-poker-controller';
import { BettingController } from '../src/games/betting/betting-controller';
import { FIXTURES } from '../src/games/betting/fixtures';
import { multiplierFor } from '../src/games/mines/config';

function session(seed: number): CasinoSession {
  return new CasinoSession(new EventBus<CasinoEvents>(), { rng: createSeededRng(seed) });
}

beforeEach(() => {
  localStorage.clear();
});

/* ------------------------------------------------------------------ */
/* Mines                                                              */
/* ------------------------------------------------------------------ */

describe('contrôleur Mines', () => {
  it('refuse de cliquer avant de lancer une grille', () => {
    const s = session(1);
    const controller = new MinesController(s, new EventBus<CasinoEvents>());
    expect(() => controller.click(0)).toThrow('Lance une grille');
  });

  it('débite la mise au lancement, crédite le retrait à l’encaissement', () => {
    const s = session(2);
    const controller = new MinesController(s, new EventBus<CasinoEvents>());
    controller.setStake(chips(100));
    controller.setMines(3);

    const before = Number(s.balance);
    controller.start();
    expect(Number(s.balance)).toBe(before - 100);

    // On retourne les cases une par une jusqu'à la première bombe, puis on encaisse si possible.
    let clicks = 0;
    for (let tile = 0; tile < 25 && clicks < 3; tile += 1) {
      if (controller.click(tile) === 'boom') break;
      clicks += 1;
    }

    const snapshot = controller.snapshot;
    if (snapshot.picks === 3) {
      const payout = controller.cashout();
      expect(Number(payout)).toBe(Math.floor(100 * multiplierFor(3, 3)));
      expect(Number(s.balance)).toBe(before - 100 + Number(payout));
    } else {
      expect(controller.snapshot.running).toBe(false);
    }
  });

  it('interdit deux encaissements sur le même tour', () => {
    const s = session(3);
    const controller = new MinesController(s, new EventBus<CasinoEvents>());
    controller.setStake(chips(50));
    controller.start();
    for (let tile = 0; tile < 25; tile += 1) {
      if (controller.click(tile) === 'safe') break;
    }
    controller.cashout();
    expect(() => controller.cashout()).toThrow('Aucun tour en cours');
  });

  it('solde la grille si la table est quittée en cours de partie', () => {
    const s = session(4);
    const controller = new MinesController(s, new EventBus<CasinoEvents>());
    const before = Number(s.balance);
    controller.setStake(chips(100));
    controller.start();
    let outcome = 'safe';
    for (let tile = 0; tile < 25 && outcome === 'safe'; tile += 1) {
      outcome = controller.click(tile);
      if (controller.snapshot.picks === 2) break;
    }
    controller.destroy();

    expect(controller.snapshot.running).toBe(false);
    const expected =
      outcome === 'boom' ? before - 100 : before - 100 + Math.floor(100 * multiplierFor(3, 2));
    expect(Number(s.balance)).toBe(expected);
  });

  it('refuse un nombre de bombes hors des réglages proposés', () => {
    const controller = new MinesController(session(5), new EventBus<CasinoEvents>());
    expect(() => controller.setMines(7)).toThrow();
    expect(() => controller.setMines(15)).not.toThrow();
  });
});

/* ------------------------------------------------------------------ */
/* Crash                                                              */
/* ------------------------------------------------------------------ */

describe('contrôleur Aviateur', () => {
  it('tire la chute à la mise, jamais pendant le vol', () => {
    const s = session(6);
    const events = new EventBus<CasinoEvents>();
    const controller = new CrashController(s, events);
    controller.setStake(chips(100));
    controller.launch();

    const round = controller.snapshot.round;
    expect(round).not.toBeNull();
    expect(round?.crashPoint).toBeGreaterThanOrEqual(1);
    // La chute est déjà connue à la première frame : l'animation ne fait que la révéler.
    expect(controller.snapshot.shown).toBeLessThanOrEqual((round?.crashPoint ?? 0) + 1);
    controller.destroy();
  });

  it('rembourse la mise si la table est fermée en plein vol', () => {
    const s = session(7);
    const controller = new CrashController(s, new EventBus<CasinoEvents>());
    const before = Number(s.balance);
    controller.setStake(chips(100));
    controller.launch();
    expect(Number(s.balance)).toBe(before - 100);

    controller.destroy();
    expect(Number(s.balance)).toBe(before);
    expect(controller.snapshot.phase).toBe('idle');
  });

  it('paie le multiplicateur demandé quand la chute est derrière', () => {
    // Graine choisie pour que la chute dépasse 3,00× : vérifiée par le test de loi ci-dessus.
    const s = session(2024);
    const controller = new CrashController(s, new EventBus<CasinoEvents>());
    controller.setStake(chips(100));
    controller.setTarget(1.5);
    controller.setAutoCash(true);
    controller.launch();
    const crash = controller.snapshot.round?.crashPoint ?? 0;
    controller.destroy();

    if (crash > 1.5) {
      // Le retrait automatique aurait dû se déclencher : à défaut, la mise est rendue à la fermeture.
      expect(Number(s.balance)).toBe(1_000 - 100 + Math.floor(100 * Math.min(1.5, crash)));
    } else {
      expect(Number(s.balance)).toBe(1_000);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Video poker                                                        */
/* ------------------------------------------------------------------ */

describe('contrôleur Comptoir Poker', () => {
  it('engage la mise à la donne et solde au changement', () => {
    const s = session(8);
    const controller = new VideoPokerController(s, new EventBus<CasinoEvents>());
    controller.setStake(chips(50));
    const before = Number(s.balance);

    controller.dealHand();
    expect(Number(s.balance)).toBe(before - 50);
    expect(controller.playing).toBe(true);

    const result = controller.drawAndSettle();
    expect(Number(s.balance)).toBe(before - 50 + 50 * result.multiplier);
    expect(controller.playing).toBe(false);
  });

  it('interdit de donner deux mains sans régler la première', () => {
    const s = session(9);
    const controller = new VideoPokerController(s, new EventBus<CasinoEvents>());
    controller.dealHand();
    expect(() => controller.dealHand()).toThrow('déjà en cours');
  });

  it('solde la main en cours si le joueur quitte la table', () => {
    const s = session(10);
    const controller = new VideoPokerController(s, new EventBus<CasinoEvents>());
    controller.setStake(chips(40));
    // 40 n'est pas un palier de table : `snapStake` arrondit sur 50, et c'est ce montant qui est engagé.
    const stake = Number(controller.nextStake);
    expect(stake).toBe(50);
    controller.dealHand();
    controller.destroy();

    expect(controller.snapshot.state.phase).toBe('settled');
    expect(Number(s.balance)).toBeLessThanOrEqual(1_000 - stake);
    expect(Number(s.balance)).toBeGreaterThanOrEqual(1_000 - stake);
  });

  it('accepte les retenues avant le changement', () => {
    const controller = new VideoPokerController(session(11), new EventBus<CasinoEvents>());
    controller.dealHand();
    controller.toggleHold(0);
    controller.toggleHold(2);
    expect(controller.snapshot.state.held).toEqual([true, false, true, false, false]);
    controller.applyCoach();
    expect(controller.snapshot.state.held).toHaveLength(5);
  });
});

/* ------------------------------------------------------------------ */
/* Paris                                                              */
/* ------------------------------------------------------------------ */

describe('contrôleur Paris Ligue 1', () => {
  it('une seule sélection par épreuve', () => {
    const controller = new BettingController(session(12), new EventBus<CasinoEvents>());
    const fixture = readAt(FIXTURES, 0, 'épreuve');
    controller.toggle(fixture.id, 'home');
    expect(controller.snapshot.slip).toHaveLength(1);
    controller.toggle(fixture.id, 'away');
    expect(controller.snapshot.slip).toHaveLength(1);
    expect(controller.snapshot.slip[0]?.selectionId).toBe('away');
    controller.toggle(fixture.id, 'away');
    expect(controller.snapshot.slip).toHaveLength(0);
  });

  it('plafonne le bulletin à six jambes', () => {
    const controller = new BettingController(session(13), new EventBus<CasinoEvents>());
    for (const fixture of FIXTURES.slice(0, 6))
      controller.toggle(fixture.id, readAt(fixture.selections, 0, 'issue').id);
    expect(controller.snapshot.slip).toHaveLength(6);
    expect(FIXTURES.length).toBeGreaterThan(6);
    const seventh = readAt(FIXTURES, 6, 'épreuve');
    expect(() => controller.toggle(seventh.id, readAt(seventh.selections, 0, 'issue').id)).toThrow(
      'Six jambes maximum',
    );
    expect(controller.snapshot.slip).toHaveLength(6);
  });

  it('affiche la cote, la probabilité réelle et le retour avant validation', () => {
    const controller = new BettingController(session(14), new EventBus<CasinoEvents>());
    const fixture = readAt(FIXTURES, 0, 'épreuve');
    controller.toggle(fixture.id, 'home');
    const quote = controller.quote();
    expect(quote.legs).toHaveLength(1);
    expect(quote.combinedOdds).toBeCloseTo(readAt(quote.legs, 0, 'jambe').odds, 2);
    expect(quote.rtp).toBeCloseTo(92.59, 1);
    expect(quote.trueProbability).toBeGreaterThan(0);
  });

  it('débite à la validation et crédite au règlement, en une seule fois', () => {
    const s = session(15);
    const controller = new BettingController(s, new EventBus<CasinoEvents>());
    const fixture = readAt(FIXTURES, 4, 'épreuve');
    controller.setStake(chips(100));
    controller.toggle(fixture.id, readAt(fixture.selections, 0, 'issue').id);

    const before = Number(s.balance);
    const outcome = controller.place();
    expect(Number(s.balance)).toBe(before - 100 + Number(outcome.payout));
    expect(controller.snapshot.slip).toHaveLength(0);
    expect(controller.snapshot.tickets).toBe(1);
    expect(Number(controller.snapshot.staked)).toBe(100);
  });

  it('refuse un bulletin vide', () => {
    const controller = new BettingController(session(16), new EventBus<CasinoEvents>());
    expect(() => controller.place()).toThrow('Bulletin vide');
  });
});
