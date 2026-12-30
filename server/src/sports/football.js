// Football simulation engine (ODDSCORE).
// Real-time only: 1s of wall-clock == 1s of match time. No artificial speed-up.
import {
  teamPower, computeRates, projectDistribution, distributionTo1X2,
  poissonSample, avg, BOOKMAKER_MARGIN,
} from './common.js';
import { clamp, round2 } from '../util.js';

const HALF_TIME_SECONDS = 900;

function emptyStats() {
  return {
    shots: 0, shotsOnTarget: 0, corners: 0, fouls: 0, yellowCards: 0,
    redCards: 0, offsides: 0, saves: 0, goals: 0, xg: 0,
  };
}

function derive(ctx) {
  const hAvg = avg(ctx.home.players.map((p) => p.rating));
  const aAvg = avg(ctx.away.players.map((p) => p.rating));
  const hForm = avg(ctx.home.players.map((p) => p.form || 50));
  const aForm = avg(ctx.away.players.map((p) => p.form || 50));
  const hPower = teamPower({ avgRating: hAvg, strength: ctx.home.team.strength, form: hForm });
  const aPower = teamPower({ avgRating: aAvg, strength: ctx.away.team.strength, form: aForm });
  const rates = computeRates(hPower, aPower, ctx.home.team.homeAdvantage || 1);
  return { hAvg, aAvg, hPower, aPower, rates };
}

function elapsedMinutes(match) {
  return (match.current_period === 1 ? match.clock_seconds : 2700 + match.clock_seconds) / 60;
}

function pickScorer(players) {
  const attackers = players.filter((p) => ['ST', 'CF', 'RW', 'LW', 'AM', 'CM', 'LF', 'RF'].includes(p.pos || p.position));
  const pool = attackers.length ? attackers : players;
  return pool[Math.floor(Math.random() * pool.length)];
}

function makeEvents() {
  return { list: [] };
}

// Scorer candidate selection: the most likely goalscorers of a squad.
const SCORER_POSITIONS = ['ST', 'CF', 'RW', 'LW', 'AM', 'LF', 'RF'];
function topScorerCandidates(players, limit = 3) {
  // Lineups read the DB `position` column while live contexts use `pos`.
  const attackers = (players || []).filter((p) => SCORER_POSITIONS.includes(p.pos || p.position));
  const pool = (attackers.length ? attackers : players || []).slice();
  pool.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  return pool.slice(0, limit);
}
function scorerWeight(p) {
  return 1 + Math.max(0, (p.rating || 70) - 70) * 0.03;
}

function pushEvent(events, type, teamId, player, data = {}, text = '') {
  events.list.push({ type, teamId, playerId: player ? player.id : null, data: { ...data, text } });
}

// ---- Public engine API -----------------------------------------------------
export const football = {
  sport: 'football',

  createState(match, ctx) {
    const state = {
      phase: 'first_half',
      stoppageAdded: false,
      halfTimeRemaining: 0,
      possession: { home: 50, away: 50 },
      stats: { home: emptyStats(), away: emptyStats() },
      playerCards: {},                 // playerId -> yellow count
      subs: { home: [], away: [] },    // player ids subbed out
      nextSubIndex: { home: 0, away: 0 },
      subMinutes: [58, 73, 85],
      firstScorer: null,
      scorers: {},                      // playerId -> number of goals scored
      derived: derive(ctx),
      commentarySeed: Math.floor(Math.random() * 1e6),
    };
    return state;
  },

  // Advance the match by `delta` real seconds. Returns event objects to persist/broadcast.
  tick(match, state, delta, ctx) {
    const events = makeEvents();
    const d = state.derived;

    // Half-time freeze.
    if (state.phase === 'half_time') {
      state.halfTimeRemaining -= delta;
      if (state.halfTimeRemaining <= 0) {
        match.current_period = 2;
        match.clock_seconds = 0;
        match.period_length = 2700;
        state.phase = 'second_half';
        pushEvent(events, 'second_half_start', null, null, {}, 'Coup d’envoi de la seconde période.');
      }
      return events.list;
    }

    const before = match.clock_seconds;
    match.clock_seconds += delta;
    const elapsed = elapsedMinutes(match);
    const fatigue = 1 - 0.18 * (elapsed / 90);

    // Possession drift toward team strength.
    const target = (d.hPower / (d.hPower + d.aPower)) * 100;
    state.possession.home = clamp(state.possession.home + (target - state.possession.home) * 0.01 + (Math.random() - 0.5) * 0.6, 20, 80);
    state.possession.away = 100 - state.possession.home;

    // GOALS (derived from expected rates so the score stays coherent with the odds).
    const goalWinHome = poissonSample((d.rates.homePer90 / 90) * (delta / 60) * fatigue);
    const goalWinAway = poissonSample((d.rates.awayPer90 / 90) * (delta / 60) * fatigue);
    for (let i = 0; i < goalWinHome; i++) this._scoreGoal(match, state, ctx, 'home', events);
    for (let i = 0; i < goalWinAway; i++) this._scoreGoal(match, state, ctx, 'away', events);

    // Flavour events (shots, corners, fouls, cards, offsides, injuries, pens, subs).
    this._flavour(match, state, ctx, delta, fatigue, events);

    // Period end handling.
    if (match.clock_seconds >= match.period_length) {
      if (!state.stoppageAdded) {
        const stop = 30 + Math.floor(Math.random() * 211); // 0:30 - 3:30
        match.period_length += stop;
        state.stoppageAdded = true;
        pushEvent(events, 'stoppage_added', null, null, { seconds: stop }, `Temps additionnel : +${Math.floor(stop / 60)} min.`);
      } else if (match.current_period === 1) {
        state.phase = 'half_time';
        state.halfTimeRemaining = HALF_TIME_SECONDS;
        pushEvent(events, 'half_time', null, null, {}, 'Mi-temps.');
      } else {
        state.phase = 'full_time';
        match.clock_seconds = match.period_length;
        pushEvent(events, 'full_time', null, null, {}, 'Fin du match.');
      }
    }
    return events.list;
  },

  _scoreGoal(match, state, ctx, side, events) {
    const opp = side === 'home' ? 'away' : 'home';
    const scorer = pickScorer(ctx[side].players);
    let assist = null;
    const others = ctx[side].players.filter((p) => p.id !== scorer.id);
    if (others.length && Math.random() < 0.7) assist = others[Math.floor(Math.random() * others.length)];

    if (side === 'home') match.home_score += 1; else match.away_score += 1;
    state.stats[side].goals += 1;
    state.stats[side].shots += 1;
    state.stats[side].shotsOnTarget += 1;
    state.stats[side].xg += +(0.7 + Math.random() * 0.5).toFixed(2);
    state.firstScorer = state.firstScorer || side;
    if (!state.scorers) state.scorers = {};
    state.scorers[scorer.id] = (state.scorers[scorer.id] || 0) + 1;

    pushEvent(events, 'goal', ctx[side].team.id, scorer, {
      scorer: scorer.name, assist: assist ? assist.name : null,
      homeScore: match.home_score, awayScore: match.away_score,
    }, `⚽ But de ${scorer.name}${assist ? ' (Passe de ' + assist.name + ')' : ''} ! ${match.home_score}-${match.away_score}.`);

    // Occasional VAR check (always confirmed to keep the score consistent).
    if (Math.random() < 0.12) {
      pushEvent(events, 'var_review', ctx[side].team.id, scorer, { confirmed: true }, 'Vérification VAR… but validé.');
    }
  },

  _flavour(match, state, ctx, delta, fatigue, events) {
    const mins = delta / 60;
    const sideFor = (side) => {
      const team = ctx[side].team;
      const opp = side === 'home' ? ctx.away : ctx.home;
      // non-goal shots
      const shots = poissonSample(0.14 * mins * fatigue);
      for (let i = 0; i < shots; i++) {
        const onTarget = Math.random() < 0.34;
        const shooter = pickScorer(ctx[side].players);
        state.stats[side].shots += 1;
        if (onTarget) {
          state.stats[side].shotsOnTarget += 1;
          const saved = Math.random() < 0.32;
          if (saved) {
            state.stats[opp === ctx.away ? 'away' : 'home'].saves += 1;
            pushEvent(events, 'save', opp.team.id, null, { by: opp.team.short_name }, `Arrêt du gardien de ${opp.team.short_name}.`);
          } else {
            pushEvent(events, 'shot_on_target', team.id, shooter, { player: shooter.name }, `Tir cadré de ${shooter.name}.`);
          }
        } else {
          pushEvent(events, 'shot', team.id, shooter, { player: shooter.name }, `Tir de ${shooter.name} non cadré.`);
        }
      }
      const corners = poissonSample(0.06 * mins * fatigue);
      for (let i = 0; i < corners; i++) { state.stats[side].corners += 1; pushEvent(events, 'corner', team.id, null, {}, `Corner pour ${team.short_name}.`); }
      const fouls = poissonSample(0.12 * mins * fatigue);
      for (let i = 0; i < fouls; i++) {
        state.stats[side].fouls += 1;
        const offender = ctx[side].players[Math.floor(Math.random() * ctx[side].players.length)];
        pushEvent(events, 'foul', team.id, offender, { player: offender.name }, `Faute de ${offender.name}.`);
      }
      const offsides = poissonSample(0.025 * mins * fatigue);
      for (let i = 0; i < offsides; i++) { state.stats[side].offsides += 1; pushEvent(events, 'offside', team.id, null, {}, `Hors-jeu signalé contre ${team.short_name}.`); }
      const yellows = poissonSample(0.03 * mins * fatigue);
      for (let i = 0; i < yellows; i++) this._card(match, state, ctx, side, events);
      const pens = poissonSample(0.012 * mins * fatigue);
      for (let i = 0; i < pens; i++) this._penalty(match, state, ctx, side, events);
      const inj = poissonSample(0.006 * mins * fatigue);
      if (inj > 0) {
        const victim = ctx[side].players[Math.floor(Math.random() * ctx[side].players.length)];
        pushEvent(events, 'injury', team.id, victim, { player: victim.name }, `Blessure de ${victim.name}, soins en cours.`);
      }
      this._maybeSubstitute(match, state, ctx, side, events);
    };
    sideFor('home');
    sideFor('away');
  },

  _card(match, state, ctx, side, events) {
    const team = ctx[side].team;
    const player = ctx[side].players[Math.floor(Math.random() * ctx[side].players.length)];
    const prev = state.playerCards[player.id] || 0;
    if (prev >= 1) {
      state.playerCards[player.id] = 2;
      state.stats[side].redCards += 1;
      state.stats[side].yellowCards += 1;
      pushEvent(events, 'red_card', team.id, player, { player: player.name }, `🟥 Carton rouge pour ${player.name} (double avertissement).`);
    } else {
      state.playerCards[player.id] = 1;
      state.stats[side].yellowCards += 1;
      pushEvent(events, 'yellow_card', team.id, player, { player: player.name }, `🟨 Carton jaune pour ${player.name}.`);
    }
  },

  _penalty(match, state, ctx, side, events) {
    const team = ctx[side].team;
    const taker = pickScorer(ctx[side].players);
    pushEvent(events, 'penalty', team.id, taker, { player: taker.name }, `Penalty pour ${team.short_name} (${taker.name}).`);
    if (Math.random() < 0.76) {
      if (side === 'home') match.home_score += 1; else match.away_score += 1;
      state.stats[side].goals += 1; state.stats[side].xg += 0.9;
      state.firstScorer = state.firstScorer || side;
      if (!state.scorers) state.scorers = {};
      state.scorers[taker.id] = (state.scorers[taker.id] || 0) + 1;
      pushEvent(events, 'penalty_scored', team.id, taker, { homeScore: match.home_score, awayScore: match.away_score }, `But sur penalty de ${taker.name} ! ${match.home_score}-${match.away_score}.`);
    } else {
      pushEvent(events, 'penalty_missed', team.id, taker, {}, `Penalty manqué par ${taker.name}.`);
    }
  },

  _maybeSubstitute(match, state, ctx, side, events) {
    // Backwards-compatible with older persisted matches where nextSubIndex was a number.
    if (typeof state.nextSubIndex === 'number') {
      state.nextSubIndex = { home: state.nextSubIndex, away: state.nextSubIndex };
    }
    const idx = state.nextSubIndex[side] || 0;
    if (idx >= state.subMinutes.length) return;
    const minute = state.subMinutes[idx];
    if (elapsedMinutes(match) < minute) return;
    state.nextSubIndex[side] = idx + 1;
    const out = ctx[side].players[Math.floor(Math.random() * ctx[side].players.length)];
    const team = ctx[side].team;
    state.subs[side].push(out.id);
    pushEvent(events, 'substitution', team.id, out, { playerOut: out.name }, `Changement ${team.short_name} : sortie de ${out.name}.`);
  },

  // -- Odds / probabilities -------------------------------------------------
  outcomeProbabilities(match, state, ctx) {
    const d = state.derived;
    const remaining = Math.max(0, 90 - elapsedMinutes(match));
    const dist = projectDistribution(match.home_score, match.away_score, d.rates.homePer90, d.rates.awayPer90, remaining);
    const x12 = distributionTo1X2(dist);
    const probs = {};
    probs['1x2_home'] = x12.home;
    probs['1x2_draw'] = x12.draw;
    probs['1x2_away'] = x12.away;

    // Anytime scorer: P(player scores at least once) from the remaining xG share.
    const remGoals = { home: d.rates.homePer90 * (remaining / 90), away: d.rates.awayPer90 * (remaining / 90) };
    for (const side of ['home', 'away']) {
      const pool = topScorerCandidates(ctx[side].players);
      const totalWeight = pool.reduce((s, p) => s + scorerWeight(p), 0) || 1;
      for (const p of pool) {
        const already = (state.scorers && state.scorers[p.id]) > 0;
        probs[`scorer_${p.id}`] = already ? 0 : 1 - Math.exp(-(remGoals[side] * scorerWeight(p)) / totalWeight);
      }
    }

    const total = match.home_score + match.away_score;
    let pOver = 0, pUnder = 0;
    for (const [k, p] of Object.entries(dist)) {
      const [h, a] = k.split('-').map(Number);
      const t = h + a;
      if (t > 2.5) pOver += p; else pUnder += p;
      if (t > 1.5) probs['ou_over_1.5'] = (probs['ou_over_1.5'] || 0) + p;
      if (t <= 1.5) probs['ou_under_1.5'] = (probs['ou_under_1.5'] || 0) + p;
      if (t > 3.5) probs['ou_over_3.5'] = (probs['ou_over_3.5'] || 0) + p;
      if (t <= 3.5) probs['ou_under_3.5'] = (probs['ou_under_3.5'] || 0) + p;
    }
    probs['ou_over_2.5'] = pOver;
    probs['ou_under_2.5'] = pUnder;

    const pHome0 = dist[`${match.home_score}-${match.home_score}`] != null ? 0 : 0; // placeholder
    // P(home scores 0 more) etc.
    let pH0 = 0, pA0 = 0;
    for (const [k, p] of Object.entries(dist)) {
      const [h, a] = k.split('-').map(Number);
      if (h === match.home_score) pH0 += p; // no additional home goals
      if (a === match.away_score) pA0 += p;
    }
    const bttsYes = 1 - pH0 - pA0 + (pH0 * pA0);
    probs['btts_yes'] = clamp(bttsYes, 0, 1);
    probs['btts_no'] = 1 - probs['btts_yes'];

    // Correct score (top outcomes + "other").
    const csKeys = ['0-0', '1-0', '0-1', '1-1', '2-0', '0-2', '2-1', '1-2', '2-2', '3-0', '0-3', '3-1', '1-3', '3-2', '2-3'];
    let csSum = 0;
    for (const key of csKeys) { probs[`cs_${key}`] = dist[key] || 0; csSum += (dist[key] || 0); }
    probs['cs_other'] = clamp(1 - csSum, 0, 1);

    // First team to score.
    const pAnyRem = 1 - (pH0 * pA0);
    const share = d.rates.homePer90 / (d.rates.homePer90 + d.rates.awayPer90 + 1e-6);
    if (state.firstScorer === 'home') { probs['fts_home'] = 1; probs['fts_away'] = 0; probs['fts_none'] = 0; }
    else if (state.firstScorer === 'away') { probs['fts_home'] = 0; probs['fts_away'] = 1; probs['fts_none'] = 0; }
    else { probs['fts_home'] = share * pAnyRem; probs['fts_away'] = (1 - share) * pAnyRem; probs['fts_none'] = 1 - pAnyRem; }

    // Double chance.
    probs['dc_home_draw'] = x12.home + x12.draw;
    probs['dc_draw_away'] = x12.draw + x12.away;
    probs['dc_home_away'] = x12.home + x12.away;

    return probs;
  },

  marketSpecs(ctx) {
    const h = ctx.home.team.short_name, a = ctx.away.team.short_name;
    return [
      { type: '1x2', name: 'Résultat (temps réglementaire)', selections: [
        { outcome_key: '1x2_home', label: `${h} gagne` },
        { outcome_key: '1x2_draw', label: 'Match nul' },
        { outcome_key: '1x2_away', label: `${a} gagne` },
      ] },
      { type: 'over_under', name: 'Plus / Moins 1.5 buts', config: { line: 1.5 }, selections: [
        { outcome_key: 'ou_over_1.5', label: 'Plus de 1.5' }, { outcome_key: 'ou_under_1.5', label: 'Moins de 1.5' },
      ] },
      { type: 'over_under', name: 'Plus / Moins 2.5 buts', config: { line: 2.5 }, selections: [
        { outcome_key: 'ou_over_2.5', label: 'Plus de 2.5' }, { outcome_key: 'ou_under_2.5', label: 'Moins de 2.5' },
      ] },
      { type: 'over_under', name: 'Plus / Moins 3.5 buts', config: { line: 3.5 }, selections: [
        { outcome_key: 'ou_over_3.5', label: 'Plus de 3.5' }, { outcome_key: 'ou_under_3.5', label: 'Moins de 3.5' },
      ] },
      { type: 'btts', name: 'Les deux équipes marquent', selections: [
        { outcome_key: 'btts_yes', label: 'Oui' }, { outcome_key: 'btts_no', label: 'Non' },
      ] },
      { type: 'first_team_to_score', name: 'Première équipe à marquer', selections: [
        { outcome_key: 'fts_home', label: h }, { outcome_key: 'fts_away', label: a }, { outcome_key: 'fts_none', label: 'Aucune' },
      ] },
      { type: 'double_chance', name: 'Double chance', selections: [
        { outcome_key: 'dc_home_draw', label: `${h} ou nul` }, { outcome_key: 'dc_draw_away', label: `Nul ou ${a}` }, { outcome_key: 'dc_home_away', label: `${h} ou ${a}` },
      ] },
      { type: 'correct_score', name: 'Score exact', selections: [
        '0-0', '1-0', '0-1', '1-1', '2-0', '0-2', '2-1', '1-2', '2-2', '3-0', '0-3', '3-1', '1-3', '3-2', '2-3',
      ].map((k) => ({ outcome_key: `cs_${k}`, label: k })).concat([{ outcome_key: 'cs_other', label: 'Autre' }]) },
      { type: 'scorer', name: 'Buteur (à tout moment)', selections: [
        ...topScorerCandidates(ctx.home.players).map((p) => ({ outcome_key: `scorer_${p.id}`, label: `${p.name} (${ctx.home.team.short_name})` })),
        ...topScorerCandidates(ctx.away.players).map((p) => ({ outcome_key: `scorer_${p.id}`, label: `${p.name} (${ctx.away.team.short_name})` })),
      ] },
    ];
  },

  evaluate(marketType, outcomeKey, match, state) {
    const h = match.home_score, a = match.away_score;
    const total = h + a;
    switch (marketType) {
      case '1x2':
        if (outcomeKey === '1x2_home') return h > a ? 'won' : 'lost';
        if (outcomeKey === '1x2_draw') return h === a ? 'won' : 'lost';
        if (outcomeKey === '1x2_away') return a > h ? 'won' : 'lost';
        return 'lost';
      case 'over_under': {
        const line = outcomeKey.includes('1.5') ? 1.5 : outcomeKey.includes('3.5') ? 3.5 : 2.5;
        const isOver = outcomeKey.startsWith('ou_over');
        return (isOver ? total > line : total < line) ? 'won' : 'lost';
      }
      case 'btts':
        if (outcomeKey === 'btts_yes') return h > 0 && a > 0 ? 'won' : 'lost';
        if (outcomeKey === 'btts_no') return h === 0 || a === 0 ? 'won' : 'lost';
        return 'lost';
      case 'first_team_to_score':
        if (state.firstScorer === 'home') return outcomeKey === 'fts_home' ? 'won' : 'lost';
        if (state.firstScorer === 'away') return outcomeKey === 'fts_away' ? 'won' : 'lost';
        return outcomeKey === 'fts_none' ? 'won' : 'lost';
      case 'double_chance':
        if (outcomeKey === 'dc_home_draw') return h >= a ? 'won' : 'lost';
        if (outcomeKey === 'dc_draw_away') return a >= h ? 'won' : 'lost';
        if (outcomeKey === 'dc_home_away') return h !== a ? 'won' : 'lost';
        return 'lost';
      case 'correct_score':
        return this.evaluateCorrectScore(outcomeKey, match);
      case 'scorer': {
        const pid = Number(String(outcomeKey).replace('scorer_', ''));
        return (state.scorers && state.scorers[pid] > 0) ? 'won' : 'lost';
      }
    }
    return 'lost';
  },

  // Override for correct_score (needs special handling).
  evaluateCorrectScore(outcomeKey, match) {
    const h = match.home_score, a = match.away_score;
    if (outcomeKey === 'cs_other') {
      const listed = ['0-0', '1-0', '0-1', '1-1', '2-0', '0-2', '2-1', '1-2', '2-2', '3-0', '0-3', '3-1', '1-3', '3-2', '2-3'];
      return listed.includes(`${h}-${a}`) ? 'lost' : 'won';
    }
    return outcomeKey === `cs_${h}-${a}` ? 'won' : 'lost';
  },

  publicSummary(match, state) {
    return {
      phase: state.phase,
      period: match.current_period,
      clockSeconds: match.clock_seconds,
      periodLength: match.period_length,
      homeScore: match.home_score,
      awayScore: match.away_score,
      possession: state.possession,
      stats: state.stats,
      firstScorer: state.firstScorer,
    };
  },
};

export default football;
