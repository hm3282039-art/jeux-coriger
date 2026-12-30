// Tennis engine (best of 3 sets) — v1 functional simulation.
// NOTE: simplified point model (game-level). To be refined in Étape 2.
import { teamPower, avg, poissonSample } from './common.js';
import { clamp, round2 } from '../util.js';

function gameWin(p) {
  // Probability of winning a game on serve given point-win probability p.
  return clamp(Math.pow(p, 4) * (15 - 4 * p), 0, 1);
}

function derive(ctx) {
  const hAvg = avg(ctx.home.players.map((p) => p.rating));
  const aAvg = avg(ctx.away.players.map((p) => p.rating));
  const hForm = avg(ctx.home.players.map((p) => p.form || 50));
  const aForm = avg(ctx.away.players.map((p) => p.form || 50));
  const hP = teamPower({ avgRating: hAvg, strength: ctx.home.team.strength, form: hForm });
  const aP = teamPower({ avgRating: aAvg, strength: ctx.away.team.strength, form: aForm });
  const homeServePoint = clamp(0.5 + (hP - 0.5) * 0.55 + 0.07, 0.4, 0.82);
  const awayServePoint = clamp(0.5 + (aP - 0.5) * 0.55 + 0.07, 0.4, 0.82);
  return { hP, aP, homeServePoint, awayServePoint, pTiebreak: clamp(0.5 + (hP - aP) * 0.6, 0.1, 0.9) };
}

function createState(match, ctx) {
  return {
    derived: derive(ctx),
    server: 'home',
    setsWon: { home: 0, away: 0 },
    currentSet: { home: 0, away: 0 },
    setIndex: 0,
    totalGames: 0,
    clockSeconds: 0,
    phase: 'play',
    firstSetWinner: null,
    setsLog: [],
    commentarySeed: Math.floor(Math.random() * 1e6),
  };
}

// Simulate a single set from a starting game score; returns winner ('home'/'away').
function simulateSet(startHome, startAway, homeServePoint, awayServePoint, pTiebreak, serverStart) {
  let h = startHome, a = startAway, server = serverStart;
  let guard = 0;
  while (guard++ < 200) {
    const sp = server === 'home' ? homeServePoint : awayServePoint;
    const homeWinsGame = server === 'home' ? Math.random() < gameWin(sp) : Math.random() < (1 - gameWin(sp));
    if (homeWinsGame) h++; else a++;
    server = server === 'home' ? 'away' : 'home';
    if ((h >= 6 || a >= 6) && Math.abs(h - a) >= 2) return h > a ? 'home' : 'away';
    if (h === 6 && a === 6) {
      // tiebreak
      return Math.random() < pTiebreak ? 'home' : 'away';
    }
  }
  return h > a ? 'home' : 'away';
}

function simulateMatch(state, iterations = 900) {
  const d = state.derived;
  let homeWin = 0, awayWin = 0, firstSetHome = 0, totalSum = 0;
  const setsCount = { '2-0': 0, '2-1': 0, '1-2': 0, '0-2': 0 };
  const gamesDist = {};
  for (let it = 0; it < iterations; it++) {
    let sh = state.setsWon.home, sa = state.setsWon.away;
    let server = state.server;
    let firstSetWinner = state.firstSetWinner;
    let total = state.totalGames;
    // Current (in-progress) set first.
    if (state.currentSet.home > 0 || state.currentSet.away > 0) {
      const w = simulateSet(state.currentSet.home, state.currentSet.away, d.homeServePoint, d.awayServePoint, d.pTiebreak, server);
      if (w === 'home') sh++; else sa++;
      total += 6;
      if (!firstSetWinner) firstSetWinner = w;
      server = server === 'home' ? 'away' : 'home';
    }
    let guard = 0;
    while (sh < 2 && sa < 2 && guard++ < 10) {
      const w = simulateSet(0, 0, d.homeServePoint, d.awayServePoint, d.pTiebreak, server);
      if (w === 'home') sh++; else sa++;
      if (!firstSetWinner) firstSetWinner = w;
      total += 6 + Math.floor(Math.random() * 4);
      server = server === 'home' ? 'away' : 'home';
    }
    if (sh > sa) homeWin++; else awayWin++;
    // Sets are recorded home-away (matches the cs_<home>-<away> outcome keys).
    const key = `${sh}-${sa}`;
    if (setsCount[key] != null) setsCount[key] += 1;
    if (firstSetWinner === 'home') firstSetHome++;
    totalSum += total;
    gamesDist[total] = (gamesDist[total] || 0) + 1;
  }
  return {
    mw_home: homeWin / iterations, mw_away: awayWin / iterations,
    fs_home: firstSetHome / iterations, fs_away: 1 - firstSetHome / iterations,
    setsCount, gamesDist, avgGames: totalSum / iterations,
  };
}

function playGame(state, ctx, events, match) {
  const d = state.derived;
  const server = state.server;
  const sp = server === 'home' ? d.homeServePoint : d.awayServePoint;
  // flavour
  const r = Math.random();
  let note = '';
  if (r < 0.12) { note = ' (Ace)'; events.list.push({ type: 'ace', teamId: ctx[server].team.id, playerId: null, data: { player: ctx[server].team.name }, text: `Ace ${ctx[server].team.name}.` }); }
  else if (r < 0.18) { note = ' (Double faute)'; events.list.push({ type: 'double_fault', teamId: ctx[server].team.id, playerId: null, data: {}, text: `Double faute ${ctx[server].team.name}.` }); }

  const homeWinsGame = server === 'home' ? Math.random() < gameWin(sp) : Math.random() < (1 - gameWin(sp));
  const wasBreak = (server === 'home' && !homeWinsGame) || (server === 'away' && homeWinsGame);
  if (homeWinsGame) state.currentSet.home++; else state.currentSet.away++;
  state.totalGames += 1;

  const winner = homeWinsGame ? 'home' : 'away';
  events.list.push({ type: wasBreak ? 'break' : 'game', teamId: ctx[winner].team.id, playerId: null, data: { winner: ctx[winner].team.name, score: `${state.currentSet.home}-${state.currentSet.away}` }, text: `${wasBreak ? 'Break ! ' : ''}Jeu ${ctx[winner].team.name} (${state.currentSet.home}-${state.currentSet.away}).` });

  // Set resolution.
  const h = state.currentSet.home, a = state.currentSet.away;
  if ((h >= 6 || a >= 6) && Math.abs(h - a) >= 2) finishSet(state, ctx, events, match);
  else if (h === 6 && a === 6) {
    events.list.push({ type: 'tiebreak', teamId: null, playerId: null, data: {}, text: 'Tie-break !' });
    const tbWinner = Math.random() < d.pTiebreak ? 'home' : 'away';
    if (tbWinner === 'home') state.currentSet.home = 7; else state.currentSet.away = 7;
    finishSet(state, ctx, events, match);
  }

  state.server = state.server === 'home' ? 'away' : 'home';
}

function finishSet(state, ctx, events, match) {
  const winner = state.currentSet.home > state.currentSet.away ? 'home' : 'away';
  state.setsWon[winner] += 1;
  if (!state.firstSetWinner) state.firstSetWinner = winner;
  events.list.push({ type: 'set', teamId: ctx[winner].team.id, playerId: null, data: { sets: `${state.setsWon.home}-${state.setsWon.away}` }, text: `Set ${ctx[winner].team.name} ! (${state.setsWon.home}-${state.setsWon.away}).` });
  state.setsLog.push(winner);
  state.currentSet = { home: 0, away: 0 };
  // Loser of previous set serves first next set (common convention).
  state.server = winner === 'home' ? 'away' : 'home';
  if (state.setsWon.home === 2 || state.setsWon.away === 2) {
    state.phase = 'full_time';
    match.home_score = state.setsWon.home;
    match.away_score = state.setsWon.away;
    match.clock_seconds = Math.floor(state.clockSeconds);
    events.list.push({ type: 'match_won', teamId: ctx[winner].team.id, playerId: null, data: { winner: ctx[winner].team.name, sets: `${state.setsWon.home}-${state.setsWon.away}` }, text: `Match remporté par ${ctx[winner].team.name} (${state.setsWon.home}-${state.setsWon.away}).` });
  }
}

export const tennis = {
  sport: 'tennis',
  createState: (match, ctx) => createState(match, ctx),
  tick(match, state, delta, ctx) {
    const events = { list: [] };
    if (state.phase === 'full_time') return events.list;
    const gamesThis = poissonSample(0.5 * (delta / 60));
    for (let i = 0; i < gamesThis; i++) {
      playGame(state, ctx, events, match);
      if (state.phase === 'full_time') break;
    }
    state.clockSeconds += gamesThis * (80 + Math.random() * 70);
    match.clock_seconds = Math.floor(state.clockSeconds);
    return events.list;
  },
  outcomeProbabilities(match, state, ctx) {
    const r = simulateMatch(state, 900);
    const probs = { mw_home: r.mw_home, mw_away: r.mw_away, fs_home: r.fs_home, fs_away: r.fs_away };
    // If the first set is already decided, that market becomes certain.
    if (state.firstSetWinner === 'home') { probs.fs_home = 1; probs.fs_away = 0; }
    else if (state.firstSetWinner === 'away') { probs.fs_home = 0; probs.fs_away = 1; }
    // Set-score probabilities (normalised to 0..1; counts are already home-away).
    const totalSets = Object.values(r.setsCount).reduce((a, b) => a + b, 0) || 1;
    probs['cs_2-0'] = (r.setsCount['2-0'] || 0) / totalSets;
    probs['cs_2-1'] = (r.setsCount['2-1'] || 0) / totalSets;
    probs['cs_1-2'] = (r.setsCount['1-2'] || 0) / totalSets;
    probs['cs_0-2'] = (r.setsCount['0-2'] || 0) / totalSets;
    const line = 21.5;
    let over = 0, under = 0;
    for (const [g, c] of Object.entries(r.gamesDist)) {
      if (Number(g) > line) over += c; else under += c;
    }
    const tot = over + under || 1;
    probs['tg_over_21.5'] = over / tot;
    probs['tg_under_21.5'] = under / tot;
    return probs;
  },
  marketSpecs(ctx) {
    const h = ctx.home.team.short_name, a = ctx.away.team.short_name;
    return [
      { type: 'match_winner', name: 'Vainqueur du match', selections: [
        { outcome_key: 'mw_home', label: h }, { outcome_key: 'mw_away', label: a },
      ] },
      { type: 'first_set', name: 'Vainqueur 1er set', selections: [
        { outcome_key: 'fs_home', label: h }, { outcome_key: 'fs_away', label: a },
      ] },
      { type: 'total_games', name: 'Total jeux 21.5', config: { line: 21.5 }, selections: [
        { outcome_key: 'tg_over_21.5', label: 'Plus de 21.5' }, { outcome_key: 'tg_under_21.5', label: 'Moins de 21.5' },
      ] },
      { type: 'correct_sets', name: 'Score en sets', selections: [
        { outcome_key: 'cs_2-0', label: '2-0' }, { outcome_key: 'cs_2-1', label: '2-1' },
        { outcome_key: 'cs_1-2', label: '1-2' }, { outcome_key: 'cs_0-2', label: '0-2' },
      ] },
    ];
  },
  evaluate(marketType, outcomeKey, match, state) {
    const h = state.setsWon.home, a = state.setsWon.away;
    if (marketType === 'match_winner') return (outcomeKey === 'mw_home') === (h > a) ? 'won' : 'lost';
    if (marketType === 'first_set') {
      if (state.firstSetWinner === 'home') return outcomeKey === 'fs_home' ? 'won' : 'lost';
      if (state.firstSetWinner === 'away') return outcomeKey === 'fs_away' ? 'won' : 'lost';
    }
    if (marketType === 'total_games') {
      const over = outcomeKey.startsWith('tg_over');
      return (over ? state.totalGames > 21.5 : state.totalGames < 21.5) ? 'won' : 'lost';
    }
    if (marketType === 'correct_sets') return outcomeKey === `${h}-${a}` ? 'won' : 'lost';
    return 'lost';
  },
  publicSummary(match, state) {
    return {
      phase: state.phase, clockSeconds: Math.floor(state.clockSeconds),
      homeScore: state.setsWon.home, awayScore: state.setsWon.away,
      currentSet: state.currentSet, server: state.server, totalGames: state.totalGames,
      firstSetWinner: state.firstSetWinner,
    };
  },
};

export default tennis;
