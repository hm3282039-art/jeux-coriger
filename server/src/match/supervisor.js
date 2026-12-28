// Match supervisor: lifecycle (start / tick / finish), real-time 1:1 clock,
// offline-pause when no session is connected, and bet settlement on finish.
import db from '../db/index.js';
import { getEngine } from '../sports/index.js';
import { probToOdds } from '../odds/index.js';
import { settleMatch } from '../betting/index.js';
import { CONFIG } from '../config.js';
import { getMatchDetail, getLiveSummaries } from './service.js';

const liveContexts = new Map(); // matchId -> ctx (teams + starters)
let pausedState = false;
let adminForcedPause = false;
let lastSummaryAt = 0;
let rt = null;
let loopTimer = null;

function sportKeyOf(sportId) {
  const r = db.prepare('SELECT key FROM sports WHERE id = ?').get(sportId);
  return r ? r.key : null;
}
function getSetting(key) {
  const r = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return r ? r.value : null;
}
function firstPeriodLength(sportKey) {
  const s = db.prepare('SELECT clock_config FROM sports WHERE key = ?').get(sportKey);
  const cfg = JSON.parse(s.clock_config);
  if (cfg.periods && cfg.periods.length) return cfg.periods[0].length;
  return 0;
}

function buildContext(match) {
  const homeTeam = db.prepare('SELECT * FROM teams WHERE id = ?').get(match.home_team_id);
  const awayTeam = db.prepare('SELECT * FROM teams WHERE id = ?').get(match.away_team_id);
  const homePlayers = db.prepare(`SELECT p.id,p.name,p.position,p.rating,p.form
    FROM match_lineups ml JOIN players p ON p.id = ml.player_id
    WHERE ml.match_id = ? AND ml.team_id = ? ORDER BY ml.id`).all(match.id, match.home_team_id);
  const awayPlayers = db.prepare(`SELECT p.id,p.name,p.position,p.rating,p.form
    FROM match_lineups ml JOIN players p ON p.id = ml.player_id
    WHERE ml.match_id = ? AND ml.team_id = ? ORDER BY ml.id`).all(match.id, match.away_team_id);
  return { home: { team: homeTeam, players: homePlayers }, away: { team: awayTeam, players: awayPlayers } };
}

function ensureLineups(match) {
  const cnt = db.prepare('SELECT COUNT(*) AS c FROM match_lineups WHERE match_id = ?').get(match.id).c;
  if (cnt > 0) return;
  for (const teamId of [match.home_team_id, match.away_team_id]) {
    const roster = db.prepare('SELECT player_id FROM team_roster WHERE team_id = ? ORDER BY is_starter DESC, player_id').all(teamId);
    const starters = roster.filter((_, i) => i < 11);
    const pick = starters.length >= 1 ? starters : roster.slice(0, 11);
    for (const r of pick) {
      db.prepare('INSERT INTO match_lineups (match_id, team_id, player_id, is_starter) VALUES (?, ?, ?, 1)')
        .run(match.id, teamId, r.player_id);
    }
  }
}

function createMarkets(match, engine, ctx, state) {
  const specs = engine.marketSpecs(ctx);
  const probs = engine.outcomeProbabilities(match, state, ctx);
  for (const spec of specs) {
    const mId = db.prepare('INSERT INTO markets (match_id, sport_id, type, name, status, config) VALUES (?, ?, ?, ?, ?, ?)')
      .run(match.id, match.sport_id, spec.type, spec.name, 'open', JSON.stringify(spec.config || {})).lastInsertRowid;
    for (const sel of spec.selections) {
      const p = probs[sel.outcome_key] || 0;
      const rawOdds = probToOdds(p);
      const odds = rawOdds ?? 1.01;
      const suspended = rawOdds == null ? 1 : 0;
      db.prepare(`INSERT INTO market_selections (market_id, label, outcome_key, odds, probability, suspended, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(mId, sel.label, sel.outcome_key, odds, p, suspended, new Date().toISOString());
    }
  }
}

export function startMatch(matchId) {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
  if (!match) throw new Error('not_found');
  if (match.status === 'live' || match.status === 'finished') return getMatchDetail(match.id);
  ensureLineups(match);
  const ctx = buildContext(match);
  const sportKey = sportKeyOf(match.sport_id);
  const engine = getEngine(sportKey);
  if (!engine) throw new Error('no_engine');
  const state = engine.createState(match, ctx);
  const now = new Date().toISOString();
  match.current_period = 1; match.clock_seconds = 0; match.period_length = firstPeriodLength(sportKey);
  const probs = engine.outcomeProbabilities(match, state, ctx);
  db.transaction(() => {
    db.prepare(`UPDATE matches SET status='live', current_period=?, clock_seconds=?, period_length=?,
      started_at=?, last_tick=?, state_json=?, probabilities_json=? WHERE id=?`)
      .run(1, 0, match.period_length, now, now, JSON.stringify(state), JSON.stringify(probs), match.id);
    createMarkets(match, engine, ctx, state);
  })();
  liveContexts.set(match.id, ctx);
  rt.emitMatch(match.id, getMatchDetail(match.id));
  rt.emitLive(getLiveSummaries());
  return getMatchDetail(match.id);
}

function updateSelectionsOdds(matchId, probs) {
  const markets = db.prepare('SELECT id FROM markets WHERE match_id = ?').all(matchId);
  const selStmt = db.prepare('SELECT id, outcome_key, odds, probability FROM market_selections WHERE market_id = ?');
  const upd = db.prepare('UPDATE market_selections SET odds = ?, probability = ?, updated_at = ? WHERE id = ?');
  const hist = db.prepare('INSERT INTO odds_history (market_selection_id, odds, probability, reason, at) VALUES (?, ?, ?, ?, ?)');
  for (const m of markets) {
    for (const sel of selStmt.all(m.id)) {
      const p = probs[sel.outcome_key];
      if (p == null) continue;
      const odds = probToOdds(p);
      if (odds == null) continue;
      if (Math.abs(sel.odds - odds) > 0.001 || Math.abs(sel.probability - p) > 0.0005) {
        hist.run(sel.id, odds, p, 'live_update', new Date().toISOString());
      }
      upd.run(odds, p, new Date().toISOString(), sel.id);
    }
  }
}

function persistStats(match, state) {
  if (!state || !state.stats) return;
  const stmt = db.prepare(`INSERT INTO match_stats (match_id, team_id, stats) VALUES (?, ?, ?)
    ON CONFLICT(match_id, team_id) DO UPDATE SET stats = excluded.stats`);
  for (const [side, teamId] of [['home', match.home_team_id], ['away', match.away_team_id]]) {
    const s = state.stats[side];
    if (s) stmt.run(match.id, teamId, JSON.stringify(s));
  }
}

function finishMatch(matchId, state) {
  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare("UPDATE matches SET status='finished', finished_at=?, state_json=? WHERE id=?")
      .run(now, JSON.stringify(state), matchId);
  })();
  liveContexts.delete(matchId);
  rt.emitMatch(matchId, getMatchDetail(matchId));
  settleMatch(matchId);
  rt.emitLive(getLiveSummaries());
}

function processMatch(id, nowMs) {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(id);
  if (!match || match.status !== 'live') return;
  let ctx = liveContexts.get(id);
  if (!ctx) { ensureLineups(match); ctx = buildContext(match); liveContexts.set(id, ctx); }
  const sportKey = sportKeyOf(match.sport_id);
  const engine = getEngine(sportKey);
  const state = JSON.parse(match.state_json || '{}');

  let delta = Math.floor((nowMs - new Date(match.last_tick).getTime()) / 1000);
  if (delta < 0) delta = 0;
  if (delta > 5) delta = 5; // cap to avoid time jumps after lags
  if (delta === 0) return;

  const events = engine.tick(match, state, delta, ctx);
  const probs = engine.outcomeProbabilities(match, state, ctx);

  db.transaction(() => {
    const insEv = db.prepare('INSERT INTO match_events (match_id, period, clock_seconds, type, team_id, player_id, data) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const ev of events) {
      insEv.run(match.id, match.current_period, match.clock_seconds, ev.type, ev.teamId, ev.playerId, JSON.stringify(ev.data));
    }
    updateSelectionsOdds(match.id, probs);
    persistStats(match, state);
    db.prepare(`UPDATE matches SET current_period=?, clock_seconds=?, period_length=?, home_score=?, away_score=?,
      state_json=?, probabilities_json=?, last_tick=? WHERE id=?`)
      .run(match.current_period, match.clock_seconds, match.period_length, match.home_score, match.away_score,
        JSON.stringify(state), JSON.stringify(probs), new Date(nowMs).toISOString(), match.id);
  })();

  if (state.phase === 'full_time' && match.status === 'live') {
    finishMatch(match.id, state);
  } else {
    rt.emitMatch(match.id, getMatchDetail(match.id));
  }
}

function tickOnce(nowMs) {
  if (pausedState) return;
  const live = db.prepare("SELECT id FROM matches WHERE status='live'").all();
  for (const { id } of live) {
    try { processMatch(id, nowMs); } catch (e) { console.error('[supervisor] match', id, 'error:', e.message); }
  }
  if (nowMs - lastSummaryAt > 2000) {
    rt.emitLive(getLiveSummaries());
    lastSummaryAt = nowMs;
  }
}

// ---- Pause / resume (offline behaviour) -------------------------------------
function shouldPause() {
  const forceRun = getSetting('simulation.forceRun');
  return adminForcedPause || (rt.getClientCount() === 0 && forceRun !== '1');
}
function setPaused(p) {
  if (p === pausedState) return;
  pausedState = p;
  if (p) {
    db.prepare("UPDATE matches SET status='paused' WHERE status='live'").run();
  } else {
    const now = Date.now();
    const rows = db.prepare("SELECT id FROM matches WHERE status='paused'").all();
    db.transaction(() => {
      for (const r of rows) db.prepare('UPDATE matches SET status=\'live\', last_tick=? WHERE id=?').run(new Date(now).toISOString(), r.id);
    })();
    for (const r of rows) {
      const m = db.prepare('SELECT * FROM matches WHERE id = ?').get(r.id);
      if (!liveContexts.has(r.id)) { ensureLineups(m); liveContexts.set(r.id, buildContext(m)); }
    }
    rt.emitLive(getLiveSummaries());
  }
}
function onClientCountChange() { setPaused(shouldPause()); }
export function adminPause() { adminForcedPause = true; setPaused(true); }
export function adminResume() { adminForcedPause = false; setPaused(shouldPause()); }
export function setForceRun(value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .run('simulation.forceRun', value ? '1' : '0');
  setPaused(shouldPause());
}

export function createSupervisor(realtime) {
  rt = realtime;
  realtime.onClientCountChange(onClientCountChange);
  return {
    startMatch,
    adminPause, adminResume, setForceRun, setPaused: (p) => setPaused(p),
    startLoop() { if (!loopTimer) loopTimer = setInterval(() => tickOnce(Date.now()), CONFIG.TICK_INTERVAL_MS); },
    stopLoop() { if (loopTimer) { clearInterval(loopTimer); loopTimer = null; } },
    getStatus() {
      const live = db.prepare("SELECT COUNT(*) AS c FROM matches WHERE status='live'").get().c;
      const paused = db.prepare("SELECT COUNT(*) AS c FROM matches WHERE status='paused'").get().c;
      return { live, paused, clientCount: rt.getClientCount(), pausedState, adminForcedPause, forceRun: getSetting('simulation.forceRun') };
    },
    // Align initial pause state with the connection count / force-run setting.
    init() { setPaused(shouldPause()); },
    // Re-settle a finished match (admin correction), with audit handled by caller.
    reSettle(matchId) { settleMatch(matchId); },
  };
}
