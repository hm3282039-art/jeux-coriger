// Basketball engine (NBA-style): 4 quarters, 2/3-point scoring, rich events.
import { teamSportEngine } from './teamSport.js';
import { poissonSample } from './common.js';

const engine = teamSportEngine({
  sport: 'basketball',
  periods: [
    { name: 'Q1', length: 720 }, { name: 'Q2', length: 720 },
    { name: 'Q3', length: 720 }, { name: 'Q4', length: 720 },
  ],
  breaks: { between: 120, halftime: 900 },
  halftimeAfterPeriod: 2,
  baseTotal: 220,
  scoreMode: 'points',
  increments: [2, 3],
  threeChance: 0.38,
  statTemplate: { points: 0, fgMade: 0, threeMade: 0, ftMade: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0, fouls: 0, turnovers: 0 },
  marketLines: { total: [200.5, 220.5], spread: [4.5] },
  flavour: (match, state, ctx, delta, fatigue, events, sport) => {
    const mins = delta / 60;
    const side = (s) => {
      const team = ctx[s].team;
      const reb = poissonSample(0.5 * mins * fatigue);
      for (let i = 0; i < reb; i++) { state.stats[s].rebounds += 1; if (Math.random() < 0.25) push(events, 'rebound', team.id, null, {}, `Rebond pour ${team.short_name}.`); }
      const stl = poissonSample(0.08 * mins * fatigue);
      for (let i = 0; i < stl; i++) { state.stats[s].steals += 1; push(events, 'steal', team.id, null, {}, `Interception ${team.short_name}.`); }
      const blk = poissonSample(0.06 * mins * fatigue);
      for (let i = 0; i < blk; i++) { state.stats[s].blocks += 1; push(events, 'block', team.id, null, {}, `Contre ${team.short_name}.`); }
      const fl = poissonSample(0.12 * mins * fatigue);
      for (let i = 0; i < fl; i++) { state.stats[s].fouls += 1; push(events, 'foul', team.id, null, {}, `Faute ${team.short_name}.`); }
    };
    side('home'); side('away');
  },
});

function push(events, type, teamId, player, data, text) {
  events.list.push({ type, teamId, playerId: player ? player.id : null, data: { ...data, text } });
}

export default engine;
