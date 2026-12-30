// Match setup helpers shared by the live supervisor and the pre-match odds engine.
import db from '../db/index.js';
import { getEngine } from '../sports/index.js';
import { probToOdds } from '../odds/index.js';

export function sportKeyOf(sportId) {
  const r = db.prepare('SELECT key FROM sports WHERE id = ?').get(sportId);
  return r ? r.key : null;
}

export function buildContext(match) {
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

export function ensureLineups(match) {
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

export function createMarkets(match, engine, ctx, state) {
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

// At kickoff: create markets if none exist yet, otherwise refresh the opening
// odds/suspensions on the pre-match markets that were already created.
export function ensureLiveMarkets(match, engine, ctx, state) {
  const cnt = db.prepare('SELECT COUNT(*) AS c FROM markets WHERE match_id = ?').get(match.id).c;
  if (cnt === 0) { createMarkets(match, engine, ctx, state); return; }
  const probs = engine.outcomeProbabilities(match, state, ctx);
  const upd = db.prepare('UPDATE market_selections SET odds = ?, probability = ?, suspended = ?, updated_at = ? WHERE id = ?');
  const now = new Date().toISOString();
  const sels = db.prepare(`SELECT ms.id, ms.outcome_key, ms.suspended FROM market_selections ms
    JOIN markets mk ON mk.id = ms.market_id WHERE mk.match_id = ?`).all(match.id);
  for (const sel of sels) {
    const p = probs[sel.outcome_key];
    if (p == null) continue;
    const rawOdds = probToOdds(p);
    upd.run(rawOdds ?? 1.01, p, rawOdds == null ? 1 : 0, now, sel.id);
  }
  db.prepare("UPDATE markets SET status = 'open' WHERE match_id = ?").run(match.id);
}

// Create pre-match lineups + markets with opening odds for a scheduled match.
export function preparePrematch(matchId) {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
  if (!match) return null;
  if (!['scheduled', 'suspended', 'paused'].includes(match.status)) return matchId;
  const existing = db.prepare('SELECT COUNT(*) AS c FROM markets WHERE match_id = ?').get(match.id).c;
  if (existing > 0) return match.id;
  const engine = getEngine(sportKeyOf(match.sport_id));
  if (!engine) return null;
  ensureLineups(match);
  const ctx = buildContext(match);
  const state = engine.createState(match, ctx);
  const probs = engine.outcomeProbabilities(match, state, ctx);
  db.transaction(() => {
    db.prepare('UPDATE matches SET state_json = ?, probabilities_json = ? WHERE id = ?')
      .run(JSON.stringify(state), JSON.stringify(probs), match.id);
    createMarkets(match, engine, ctx, state);
  })();
  return match.id;
}

// Backfill: give every scheduled match opening odds (pre-match betting), and
// rebuild stale pre-match markets (no bets placed yet) when a new market type
// was added to the sport engine (e.g. the "Buteur" market).
export function backfillPrematchMarkets() {
  const rows = db.prepare(`SELECT id FROM matches
    WHERE status IN ('scheduled', 'suspended', 'paused')`).all();
  let n = 0;
  for (const r of rows) {
    try {
      const existing = db.prepare('SELECT id, type FROM markets WHERE match_id = ?').all(r.id);
      if (existing.length === 0) {
        if (preparePrematch(r.id)) n += 1;
        continue;
      }
      const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(r.id);
      const engine = getEngine(sportKeyOf(match.sport_id));
      if (!engine) continue;
      // Can this match still be rebuilt safely? Only if nobody bet on it.
      const betCount = db.prepare(`SELECT COUNT(*) AS c FROM bet_selections bs
        JOIN markets mk ON mk.id = bs.market_id WHERE mk.match_id = ?`).get(r.id).c;
      if (betCount > 0) continue;
      ensureLineups(match);
      const ctx = buildContext(match);
      const specs = engine.marketSpecs(ctx);
      const expected = specs.map((s) => s.type);
      const present = new Set(existing.map((m) => m.type));
      const missing = expected.some((t) => !present.has(t));
      // Also rebuild when the market set exists but its selections are stale
      // (e.g. a player-market now targeting different players).
      let stale = false;
      if (!missing) {
        for (const spec of specs) {
          const mk = db.prepare('SELECT id FROM markets WHERE match_id = ? AND type = ? ORDER BY id LIMIT 1').get(r.id, spec.type);
          if (!mk) continue;
          const have = db.prepare('SELECT outcome_key FROM market_selections WHERE market_id = ? ORDER BY id').all(mk.id).map((x) => x.outcome_key);
          const want = spec.selections.map((s) => s.outcome_key);
          if (have.length !== want.length || have.some((k, i) => k !== want[i])) { stale = true; break; }
        }
      }
      if (!missing && !stale) continue;
      db.transaction(() => {
        const marketIds = existing.map((m) => m.id);
        const ph = marketIds.map(() => '?').join(',');
        db.prepare(`DELETE FROM odds_history WHERE market_selection_id IN
          (SELECT id FROM market_selections WHERE market_id IN (${ph}))`).run(...marketIds);
        db.prepare(`DELETE FROM market_selections WHERE market_id IN (${ph})`).run(...marketIds);
        db.prepare('DELETE FROM markets WHERE match_id = ?').run(r.id);
      })();
      if (preparePrematch(r.id)) n += 1;
    } catch (e) { console.error('[prematch] match', r.id, e.message); }
  }
  return n;
}
