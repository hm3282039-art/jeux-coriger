// Generic engine factory for team sports with period-based clocks
// (basketball, NHL). Parameterised so adding a sport is configuration-only.
import { teamPower, computeRates, poissonSample, avg, projectDistribution, distributionTo1X2 } from './common.js';
import { clamp, round2 } from '../util.js';

function derive(ctx) {
  const hAvg = avg(ctx.home.players.map((p) => p.rating));
  const aAvg = avg(ctx.away.players.map((p) => p.rating));
  const hForm = avg(ctx.home.players.map((p) => p.form || 50));
  const aForm = avg(ctx.away.players.map((p) => p.form || 50));
  const hPower = teamPower({ avgRating: hAvg, strength: ctx.home.team.strength, form: hForm });
  const aPower = teamPower({ avgRating: aAvg, strength: ctx.away.team.strength, form: aForm });
  const rates = computeRates(hPower, aPower, ctx.home.team.homeAdvantage || 1);
  return { hPower, aPower, rates };
}

function emptyStats(template) {
  return { ...template };
}

export function teamSportEngine(config) {
  const {
    sport, periods, breaks, halftimeAfterPeriod = 2,
    baseTotal, scoreMode, increments, threeChance = 0,
    statTemplate, flavour, marketLines,
    playerMarkets = [],
  } = config;

  const totalMatchMinutes = (periods.reduce((s, p) => s + p.length, 0) / 60);

  function elapsedMinutes(match) {
    let mins = 0;
    for (let i = 1; i < match.current_period; i++) mins += periods[i - 1].length / 60;
    mins += match.clock_seconds / 60;
    return mins;
  }

  function createState(match, ctx) {
    return {
      phase: 'play',
      stoppageAdded: false,
      breakRemaining: 0,
      nextPeriodLen: periods[0].length,
      stats: { home: emptyStats(statTemplate), away: emptyStats(statTemplate) },
      derived: derive(ctx),
      firstScorer: null,
      flavourState: {},
      subMinutes: config.subMinutes || [],
      nextSubIndex: 0,
      scorers: {},
      commentarySeed: Math.floor(Math.random() * 1e6),
    };
  }

  // Pick the players for a player-market: best-rated at the listed positions.
  function candidates(players, positions, perTeam) {
    const eligible = (players || []).filter((p) => positions.includes(p.position || p.pos));
    const pool = (eligible.length ? eligible : players || []).slice();
    pool.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return pool.slice(0, perTeam);
  }

  // Weight a player's chance to score by rating (higher rating → more likely).
  function weightFor(p) {
    return 1 + Math.max(0, (p.rating || 70) - 70) * 0.03;
  }

  function tick(match, state, delta, ctx) {
    const events = { list: [] };
    const d = state.derived;

    if (state.phase === 'break') {
      state.breakRemaining -= delta;
      if (state.breakRemaining <= 0) {
        match.current_period += 1;
        match.clock_seconds = 0;
        match.period_length = periods[match.current_period - 1].length;
        state.phase = 'play';
        events.list.push({ type: 'period_start', teamId: null, playerId: null, data: { period: match.current_period } });
      }
      return events.list;
    }

    match.clock_seconds += delta;
    const elapsed = elapsedMinutes(match);
    const fatigue = 1 - 0.12 * (elapsed / totalMatchMinutes);

    // Scoring events (divide by average points per score so basketball totals stay realistic).
    const avgPtsPerScore = scoreMode === 'points' && increments.length > 1
      ? increments[0] * (1 - threeChance) + increments[1] * threeChance
      : increments[0];
    const eventsPer90Scale = (baseTotal / avgPtsPerScore) / 2.55;
    const homePoss = poissonSample((d.rates.homePer90 / 90) * (delta / 60) * fatigue * eventsPer90Scale);
    const awayPoss = poissonSample((d.rates.awayPer90 / 90) * (delta / 60) * fatigue * eventsPer90Scale);
    for (let i = 0; i < homePoss; i++) score(match, state, ctx, 'home', events);
    for (let i = 0; i < awayPoss; i++) score(match, state, ctx, 'away', events);

    // Flavour.
    if (flavour) flavour(match, state, ctx, delta, fatigue, events, sport);

    // Period end.
    if (match.clock_seconds >= match.period_length) {
      if (match.current_period < periods.length) {
        const isHalf = match.current_period === halftimeAfterPeriod;
        state.phase = 'break';
        state.breakRemaining = isHalf ? breaks.halftime : breaks.between;
        events.list.push({ type: isHalf ? 'half_time' : 'period_end', teamId: null, playerId: null, data: { period: match.current_period } });
      } else {
        state.phase = 'full_time';
        match.clock_seconds = match.period_length;
        events.list.push({ type: 'full_time', teamId: null, playerId: null, data: {} });
      }
    }
    return events.list;
  }

  function score(match, state, ctx, side, events) {
    const team = ctx[side].team;
    let pts = increments[0];
    if (scoreMode === 'points' && increments.length > 1 && Math.random() < threeChance) pts = increments[1];
    if (side === 'home') match.home_score += pts; else match.away_score += pts;
    state.stats[side].points = (state.stats[side].points || 0) + pts;
    state.firstScorer = state.firstScorer || side;

    let label;
    if (scoreMode === 'points') {
      if (pts === 3) { state.stats[side].threeMade = (state.stats[side].threeMade || 0) + 1; state.stats[side].fgMade = (state.stats[side].fgMade || 0) + 1; label = '🏀 Panier à 3 points'; }
      else { state.stats[side].fgMade = (state.stats[side].fgMade || 0) + 1; label = '🏀 Panier à 2 points'; }
    } else {
      state.stats[side].goals = (state.stats[side].goals || 0) + 1;
      label = '🏒 But';
    }
    const scorer = ctx[side].players[Math.floor(Math.random() * ctx[side].players.length)];
    if (scorer) {
      if (!state.scorers) state.scorers = {};
      state.scorers[scorer.id] = (state.scorers[scorer.id] || 0) + 1;
    }
    events.list.push({ type: scoreMode === 'points' ? 'basket' : 'goal', teamId: team.id, playerId: scorer?.id ?? null, data: { player: scorer?.name || '', points: pts, homeScore: match.home_score, awayScore: match.away_score }, text: `${label} - ${scorer?.name || team.short_name} (${match.home_score}-${match.away_score}).` });
  }

  function outcomeProbabilities(match, state, ctx) {
    const d = state.derived;
    const remaining = Math.max(0, totalMatchMinutes - elapsedMinutes(match));
    const dist = projectPoints(match.home_score, match.away_score, d.rates.homePer90 * (baseTotal / 2.55), d.rates.awayPer90 * (baseTotal / 2.55), remaining);
    const x12 = distributionTo1X2(dist);
    const probs = {
      'ml_home': x12.home, 'ml_draw': x12.draw, 'ml_away': x12.away,
    };
    const total = match.home_score + match.away_score;
    for (const line of marketLines.total) {
      let over = 0, under = 0;
      for (const [k, p] of Object.entries(dist)) {
        const [h, a] = k.split('-').map(Number);
        if (h + a > line) over += p; else under += p;
      }
      probs[`tot_over_${line}`] = over;
      probs[`tot_under_${line}`] = under;
    }
    // Handicap (spread) for home: home - spread.
    for (const spread of marketLines.spread || []) {
      let homeCover = 0, awayCover = 0;
      for (const [k, p] of Object.entries(dist)) {
        const [h, a] = k.split('-').map(Number);
        if (h - a > spread) homeCover += p; else if (h - a < spread) awayCover += p; else { homeCover += p / 2; awayCover += p / 2; }
      }
      probs[`spread_home_${spread}`] = homeCover;
      probs[`spread_away_${spread}`] = awayCover;
    }
    if (state.firstScorer === 'home') { probs['fts_home'] = 1; probs['fts_away'] = 0; }
    else if (state.firstScorer === 'away') { probs['fts_home'] = 0; probs['fts_away'] = 1; }
    else { const share = d.rates.homePer90 / (d.rates.homePer90 + d.rates.awayPer90 + 1e-6); const pAny = 1 - dist[`${match.home_score}-${match.away_score}`] || 1; probs['fts_home'] = share * pAny; probs['fts_away'] = (1 - share) * pAny; }

    // Player markets (e.g. anytime scorer for NHL): Poisson from remaining scoring rate.
    if (playerMarkets.length) {
      const remScale = remaining / 90;
      for (const pm of playerMarkets) {
        for (const side of ['home', 'away']) {
          const pool = candidates(ctx[side].players, pm.positions || [], pm.perTeam || 3);
          const totalW = pool.reduce((s, p) => s + weightFor(p), 0) || 1;
          const sideRate = d.rates[`${side}Per90`] * (baseTotal / 2.55) * remScale;
          for (const p of pool) {
            const already = state.scorers && state.scorers[p.id] > 0;
            probs[`${pm.prefix}_${p.id}`] = already ? 0 : 1 - Math.exp(-(sideRate * weightFor(p)) / totalW);
          }
        }
      }
    }
    return probs;
  }

  function marketSpecs(ctx) {
    const h = ctx.home.team.short_name, a = ctx.away.team.short_name;
    const specs = [
      { type: 'moneyline', name: 'Vainqueur du match', selections: [
        { outcome_key: 'ml_home', label: `${h} gagne` }, { outcome_key: 'ml_draw', label: 'Match nul' }, { outcome_key: 'ml_away', label: `${a} gagne` },
      ] },
      { type: 'first_team_to_score', name: 'Première équipe à marquer', selections: [
        { outcome_key: 'fts_home', label: h }, { outcome_key: 'fts_away', label: a },
      ] },
    ];
    for (const line of marketLines.total) {
      specs.push({ type: 'total', name: `Total ${line > 0 ? '+' : ''}${line} ${scoreMode === 'points' ? 'pts' : 'buts'}`, config: { line }, selections: [
        { outcome_key: `tot_over_${line}`, label: 'Plus' }, { outcome_key: `tot_under_${line}`, label: 'Moins' },
      ] });
    }
    for (const s of marketLines.spread || []) {
      specs.push({ type: 'handicap', name: `Handicap ${s > 0 ? '+' : ''}${s}`, config: { spread: s }, selections: [
        { outcome_key: `spread_home_${s}`, label: `${h} -${s}` }, { outcome_key: `spread_away_${s}`, label: `${a} +${s}` },
      ] });
    }
    for (const pm of playerMarkets) {
      specs.push({
        type: pm.type,
        name: pm.name,
        selections: [
          ...candidates(ctx.home.players, pm.positions || [], pm.perTeam || 3)
            .map((p) => ({ outcome_key: `${pm.prefix}_${p.id}`, label: `${p.name} (${h})` })),
          ...candidates(ctx.away.players, pm.positions || [], pm.perTeam || 3)
            .map((p) => ({ outcome_key: `${pm.prefix}_${p.id}`, label: `${p.name} (${a})` })),
        ],
      });
    }
    return specs;
  }

  function evaluate(marketType, outcomeKey, match, state) {
    const h = match.home_score, a = match.away_score;
    const total = h + a;
    if (marketType === 'moneyline') {
      if (outcomeKey === 'ml_home') return h > a ? 'won' : 'lost';
      if (outcomeKey === 'ml_draw') return h === a ? 'won' : 'lost';
      if (outcomeKey === 'ml_away') return a > h ? 'won' : 'lost';
    }
    if (marketType === 'first_team_to_score') {
      if (state.firstScorer === 'home') return outcomeKey === 'fts_home' ? 'won' : 'lost';
      if (state.firstScorer === 'away') return outcomeKey === 'fts_away' ? 'won' : 'lost';
    }
    if (marketType === 'total') {
      const line = Number(outcomeKey.split('_')[2]);
      const over = outcomeKey.startsWith('tot_over');
      return (over ? total > line : total < line) ? 'won' : 'lost';
    }
    if (marketType === 'handicap') {
      const spread = Number(outcomeKey.split('_')[2]);
      const isHome = outcomeKey.startsWith('spread_home');
      const diff = isHome ? h - a - spread : a - h + spread;
      return diff > 0 ? 'won' : diff < 0 ? 'lost' : 'void';
    }
    if (marketType === 'scorer') {
      const pid = Number(String(outcomeKey).replace('scorer_', ''));
      return state.scorers && state.scorers[pid] > 0 ? 'won' : 'lost';
    }
    return 'lost';
  }

  function publicSummary(match, state) {
    return {
      phase: state.phase, period: match.current_period, clockSeconds: match.clock_seconds,
      periodLength: match.period_length, homeScore: match.home_score, awayScore: match.away_score,
      stats: state.stats, firstScorer: state.firstScorer,
    };
  }

  return { sport, createState, tick, outcomeProbabilities, marketSpecs, evaluate, publicSummary };
}

function projectPoints(homePts, awayPts, homePer90, awayPer90, minutesRemaining, cap = 24) {
  // Fast projection: cap keeps live ticks instant (<1ms) while remaining accurate for NHL & low-remaining NBA.
  const hRem = Math.max(0, homePer90 * (minutesRemaining / 90));
  const aRem = Math.max(0, awayPer90 * (minutesRemaining / 90));
  if (hRem > 15 || aRem > 15) {
    // Gaussian-style fast approximation for high-scoring basketball games.
    const dist = {};
    const step = 4;
    let total = 0;
    const hSd = Math.sqrt(hRem);
    const aSd = Math.sqrt(aRem);
    for (let dh = -3 * step; dh <= 3 * step; dh += step) {
      for (let da = -3 * step; da <= 3 * step; da += step) {
        const h = Math.max(0, Math.round(hRem + dh * (hSd / step)));
        const a = Math.max(0, Math.round(aRem + da * (aSd / step)));
        const z = (dh / step) ** 2 + (da / step) ** 2;
        const p = Math.exp(-0.5 * z);
        const key = `${homePts + h}-${awayPts + a}`;
        dist[key] = (dist[key] || 0) + p;
        total += p;
      }
    }
    if (total > 0) for (const k of Object.keys(dist)) dist[k] /= total;
    return dist;
  }
  return projectDistribution(homePts, awayPts, homePer90, awayPer90, minutesRemaining, cap);
}
