// NHL engine: 3 periods, 1-point goals, shots/saves/penalties/power play.
import { teamSportEngine } from './teamSport.js';
import { poissonSample } from './common.js';

const engine = teamSportEngine({
  sport: 'nhl',
  periods: [
    { name: 'P1', length: 1200 }, { name: 'P2', length: 1200 }, { name: 'P3', length: 1200 },
  ],
  breaks: { between: 1000, halftime: 1200 },
  halftimeAfterPeriod: 2,
  baseTotal: 6,
  scoreMode: 'goals',
  increments: [1],
  statTemplate: { goals: 0, shots: 0, saves: 0, penalties: 0, powerplayGoals: 0, faceoffs: 0 },
  marketLines: { total: [5.5, 6.5], spread: [1.5] },
  playerMarkets: [
    {
      type: 'scorer',
      name: 'Buteur (à tout moment)',
      positions: ['C', 'LW', 'RW', 'F'],
      perTeam: 3,
      prefix: 'scorer',
    },
  ],
  flavour: (match, state, ctx, delta, fatigue, events, sport) => {
    const mins = delta / 60;
    const side = (s) => {
      const team = ctx[s].team;
      const shots = poissonSample(0.32 * mins * fatigue);
      for (let i = 0; i < shots; i++) {
        state.stats[s].shots += 1;
        const onTarget = Math.random() < 0.55;
        const opp = s === 'home' ? 'away' : 'home';
        if (onTarget) {
          const saved = Math.random() < 0.6;
          if (saved) { state.stats[opp].saves += 1; push(events, 'save', ctx[opp].team.id, null, {}, `Arrêt du gardien (${ctx[opp].team.short_name}).`); }
          else push(events, 'shot_on_target', team.id, null, {}, `Tir cadré ${team.short_name}.`);
        } else push(events, 'shot', team.id, null, {}, `Tir ${team.short_name}.`);
      }
      const pen = poissonSample(0.07 * mins * fatigue);
      for (let i = 0; i < pen; i++) { state.stats[s].penalties += 1; push(events, 'penalty', team.id, null, {}, `Pénalité ${team.short_name} (supériorité numérique).`); }
      const fo = poissonSample(0.4 * mins * fatigue);
      for (let i = 0; i < fo; i++) state.stats[s].faceoffs += 1;
    };
    side('home'); side('away');
  },
});

function push(events, type, teamId, player, data, text) {
  events.list.push({ type, teamId, playerId: player ? player.id : null, data: { ...data, text } });
}

export default engine;
