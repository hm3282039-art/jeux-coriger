// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { chips } from '../src/core/money/chips';
import { CasinoSession } from '../src/core/session/casino-session';
import { EventBus } from '../src/core/events/event-bus';
import type { CasinoEvents } from '../src/core/events/casino-events';
import { createSeededRng } from '../src/core/rng/random-source';
import { RouletteController } from '../src/games/roulette/roulette-controller';

function harness(seed = 3): { controller: RouletteController; session: CasinoSession } {
  const events = new EventBus<CasinoEvents>();
  const session = new CasinoSession(events, { rng: createSeededRng(seed) });
  return { session, controller: new RouletteController(session, events) };
}

beforeEach(() => {
  localStorage.clear();
});

describe('tapis', () => {
  it('empile les jetons sur une même case au lieu de dupliquer la ligne', () => {
    const { controller } = harness();
    expect(controller.place('red', null, chips(50))).toBe(true);
    expect(controller.place('red', null, chips(50))).toBe(true);

    const slip = controller.snapshot.slip;
    expect(slip).toHaveLength(1);
    expect(Number(slip[0]?.amount)).toBe(100);
    expect(controller.amountOn('red')).toBe(100);
    expect(Number(controller.total)).toBe(100);
  });

  it('accepte plusieurs cases différentes', () => {
    const { controller } = harness();
    controller.place('straight', 17, chips(25));
    controller.place('dozen', 2, chips(50));
    controller.place('column', 1, chips(10));
    expect(controller.snapshot.slip).toHaveLength(3);
    expect(Number(controller.total)).toBe(85);
  });

  it('refuse de dépasser le plafond de table sur une case', () => {
    const { controller } = harness();
    expect(controller.place('red', null, chips(500))).toBe(true);
    expect(controller.place('red', null, chips(10))).toBe(false);
    expect(Number(controller.total)).toBe(500);
  });

  it('refuse un tapis plus gros que la cagnotte', () => {
    const { session, controller } = harness();
    const ticket = session.openRound('slots', chips(940), 'vider la cagnotte');
    session.closeRound(ticket, chips(0), 'perdu');
    expect(Number(session.balance)).toBe(60);
    expect(controller.place('black', null, chips(100))).toBe(false);
    expect(controller.place('black', null, chips(50))).toBe(true);
  });

  it('nomme les cases comme un croupier', () => {
    const { controller } = harness();
    controller.place('straight', 7, chips(10));
    controller.place('dozen', 3, chips(10));
    const labels = controller.snapshot.slip.map((bet) => bet.label);
    expect(labels).toEqual(['Plein 7', 'Douzaine 3']);
  });

  it('retire une case et vide le tapis', () => {
    const { controller } = harness();
    controller.place('red', null, chips(10));
    controller.place('odd', null, chips(10));
    controller.remove('red');
    expect(controller.snapshot.slip.map((bet) => bet.kind)).toEqual(['odd']);
    controller.clearSlip();
    expect(controller.snapshot.slip).toHaveLength(0);
  });
});

describe('lancement', () => {
  it('refuse de lancer un tapis vide', () => {
    const { controller } = harness();
    expect(() => controller.spin()).toThrow('Aucune mise');
  });

  it('débite le tapis puis crédite le gain, solde tenu', () => {
    const { session, controller } = harness(11);
    const before = Number(session.balance);
    controller.place('red', null, chips(100));
    const result = controller.spin();

    const net = Number(result.totals.paid) - Number(result.totals.staked);
    expect(Number(session.balance)).toBe(before + net);
    expect([0, 200]).toContain(Number(result.totals.paid));
  });

  it('n’accepte pas deux lancers du même tapis', () => {
    const { session, controller } = harness(4);
    controller.place('black', null, chips(10));
    const before = Number(session.balance);
    controller.spin();
    // Le tapis est conservé (usage de table) : relancer engage une nouvelle mise.
    expect(controller.snapshot.slip).toHaveLength(1);
    controller.spin();
    expect(Number(session.balance)).toBeLessThanOrEqual(before);
  });

  it('note l’historique des 18 dernières cases', () => {
    const { controller } = harness(9);
    controller.place('even', null, chips(10));
    for (let i = 0; i < 25; i += 1) controller.spin();
    expect(controller.snapshot.history).toHaveLength(18);
    expect(controller.snapshot.spins).toBe(25);
  });

  it('compte les tours dans la session', () => {
    const { session, controller } = harness(12);
    controller.place('red', null, chips(10));
    const rounds = session.statistics.rounds;
    controller.spin();
    expect(session.statistics.rounds).toBe(rounds + 1);
    expect(session.statistics.wagered).toBeGreaterThanOrEqual(10);
  });
});

describe('comptabilité sur la durée', () => {
  it('chaque euro du tapis passe par la banque, sans fuite', () => {
    const { session, controller } = harness(77);
    let paid = 0;
    let staked = 0;
    let deltaAttendu = 0;

    for (let i = 0; i < 5_000; i += 1) {
      if (Number(session.balance) < 100) session.bailout();
      controller.place('red', null, chips(50));
      const result = controller.spin();
      staked += Number(result.totals.staked);
      paid += Number(result.totals.paid);
      deltaAttendu += Number(result.totals.paid) - Number(result.totals.staked);
      controller.clearSlip();
    }

    // Le solde a bougé du cumul des gains nets, plus les renflouages gratuits.
    const grants = session.refillCount * 500;
    expect(Number(session.balance)).toBe(1_000 + grants + deltaAttendu);

    // Contrôlé par le test `roulette.test.ts` à 400 000 tours ; ici, simple veille : rien ne dérape.
    expect((paid / staked) * 100).toBeGreaterThan(92);
    expect((paid / staked) * 100).toBeLessThan(103);
  });
});

describe('table fermée', () => {
  it('rembourse un tapis engagé et non réglé', () => {
    const { session, controller } = harness(5);
    const before = Number(session.balance);
    controller.place('red', null, chips(50));
    // Simulation d'un abandon de tour (le spin normal ne laisse jamais de ticket ouvert).
    const ticket = session.openRound('roulette', chips(50), 'test');
    session.abandon(ticket, 'départ');
    expect(Number(session.balance)).toBe(before);
    controller.destroy();
  });
});
