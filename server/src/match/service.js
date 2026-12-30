// Read-model for matches, competitions, sports, leaderboards.
// Shared by the REST API and the simulation supervisor (single source of truth).
import db from '../db/index.js';
import { getEngine } from '../sports/index.js';

export function getSports() {
  return db.prepare('SELECT * FROM sports ORDER BY id').all();
}

export function getSportByKey(key) {
  return db.prepare('SELECT * FROM sports WHERE key = ?').get(key);
}

export function getCompetitions(sportId = null) {
  const rows = sportId
    ? db.prepare('SELECT * FROM competitions WHERE sport_id = ? ORDER BY name').all(sportId)
    : db.prepare('SELECT * FROM competitions ORDER BY sport_id, name').all();
  const sportKeys = Object.fromEntries(db.prepare('SELECT id, key, name FROM sports').all().map((s) => [s.id, s]));
  const countStmt = db.prepare(`SELECT
      SUM(CASE WHEN status IN ('live','paused') THEN 1 ELSE 0 END) AS live,
      SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS upcoming
    FROM matches WHERE competition_id = ?`);
  return rows.map((c) => {
    const cnt = countStmt.get(c.id) || { live: 0, upcoming: 0 };
    return {
      ...c,
      sport: sportKeys[c.sport_id]?.key || null,
      sportName: sportKeys[c.sport_id]?.name || null,
      liveCount: cnt.live || 0,
      upcomingCount: cnt.upcoming || 0,
    };
  });
}

export function getTeam(id) {
  return db.prepare('SELECT * FROM teams WHERE id = ?').get(id);
}

export function getMatchRow(id) {
  return db.prepare('SELECT * FROM matches WHERE id = ?').get(id);
}

export function getMatchDetail(matchId) {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
  if (!match) return null;
  const sport = db.prepare('SELECT * FROM sports WHERE id = ?').get(match.sport_id);
  const competition = db.prepare('SELECT * FROM competitions WHERE id = ?').get(match.competition_id);
  const home = db.prepare('SELECT * FROM teams WHERE id = ?').get(match.home_team_id);
  const away = db.prepare('SELECT * FROM teams WHERE id = ?').get(match.away_team_id);

  const markets = db.prepare('SELECT * FROM markets WHERE match_id = ? ORDER BY id').all(matchId).map((m) => ({
    ...m,
    config: JSON.parse(m.config || '{}'),
    selections: db.prepare('SELECT * FROM market_selections WHERE market_id = ? ORDER BY id').all(m.id),
  }));

  const lineups = {
    home: db.prepare(`SELECT p.id, p.name, p.position, p.rating, ml.is_starter AS starter
                      FROM match_lineups ml JOIN players p ON p.id = ml.player_id
                      WHERE ml.match_id = ? AND ml.team_id = ? ORDER BY ml.id`).all(matchId, home.id),
    away: db.prepare(`SELECT p.id, p.name, p.position, p.rating, ml.is_starter AS starter
                      FROM match_lineups ml JOIN players p ON p.id = ml.player_id
                      WHERE ml.match_id = ? AND ml.team_id = ? ORDER BY ml.id`).all(matchId, away.id),
  };

  const rawEvents = db.prepare('SELECT * FROM match_events WHERE match_id = ? ORDER BY id DESC LIMIT 80').all(matchId).reverse();
  const teamName = (id) => (id ? (db.prepare('SELECT short_name FROM teams WHERE id = ?').get(id)?.short_name || '') : '');
  const playerName = (id) => (id ? (db.prepare('SELECT name FROM players WHERE id = ?').get(id)?.name || '') : '');
  const events = rawEvents.map((e) => ({
    id: e.id, type: e.type, period: e.period, clockSeconds: e.clock_seconds,
    teamId: e.team_id, teamName: teamName(e.team_id), playerName: playerName(e.player_id),
    data: JSON.parse(e.data || '{}'),
  }));

  const state = JSON.parse(match.state_json || '{}');
  const engine = getEngine(sport.key);
  const summary = engine ? engine.publicSummary(match, state) : null;

  const oddsHistory = db.prepare(`
    SELECT oh.id, oh.market_selection_id AS selectionId, ms.label, ms.outcome_key AS outcomeKey,
           mk.name AS marketName, oh.odds, oh.probability, oh.reason, oh.at
    FROM odds_history oh
    JOIN market_selections ms ON ms.id = oh.market_selection_id
    JOIN markets mk ON mk.id = ms.market_id
    WHERE mk.match_id = ?
    ORDER BY oh.id DESC LIMIT 60
  `).all(matchId);

  // Real activity counter: selections that received at least one bet in the last 5 minutes.
  const recentRows = db.prepare(`
    SELECT bs.selection_id AS selectionId, COUNT(*) AS c
    FROM bet_selections bs JOIN bets b ON b.id = bs.bet_id
    WHERE bs.match_id = ? AND b.created_at >= datetime('now', '-5 minutes')
    GROUP BY bs.selection_id
  `).all(matchId);
  const recentBets = {};
  for (const r of recentRows) recentBets[r.selectionId] = r.c;

  return {
    match: {
      id: match.id, sport: sport.key, sportName: sport.name, competition: competition?.name,
      status: match.status, scheduledAt: match.scheduled_at, startedAt: match.started_at,
      finishedAt: match.finished_at, currentPeriod: match.current_period,
      clockSeconds: match.clock_seconds, periodLength: match.period_length,
      homeScore: match.home_score, awayScore: match.away_score,
      probabilities: JSON.parse(match.probabilities_json || '{}'),
    },
    home, away, markets, lineups, events, state, summary, oddsHistory, recentBets,
  };
}

function getPrimaryMarket(matchId) {
  const mk = db.prepare(
    `SELECT * FROM markets WHERE match_id = ? AND type IN ('1x2','moneyline','match_winner') ORDER BY id LIMIT 1`
  ).get(matchId);
  if (!mk) return null;
  const selections = db.prepare('SELECT id, label, outcome_key, odds, suspended FROM market_selections WHERE market_id = ? ORDER BY id').all(mk.id);
  return { id: mk.id, type: mk.type, name: mk.name, status: mk.status, selections };
}

// A few extra markets shown on the match card (double chance, plus/minus, handicap…).
function getExtraMarkets(matchId, limit = 3) {
  const rows = db.prepare(
    `SELECT * FROM markets WHERE match_id = ? AND type NOT IN ('1x2','moneyline','match_winner')
     ORDER BY id LIMIT ?`
  ).all(matchId, limit);
  return rows.map((mk) => ({
    id: mk.id, type: mk.type, name: mk.name, status: mk.status,
    selections: db.prepare('SELECT id, label, outcome_key, odds, suspended FROM market_selections WHERE market_id = ? ORDER BY id').all(mk.id),
  }));
}

function getRecentBetCounts(matchIds) {
  if (!matchIds.length) return {};
  const placeholders = matchIds.map(() => '?').join(',');
  const rows = db.prepare(`SELECT bs.match_id AS matchId, COUNT(*) AS c
    FROM bet_selections bs JOIN bets b ON b.id = bs.bet_id
    WHERE b.created_at >= datetime('now', '-5 minutes') AND bs.match_id IN (${placeholders})
    GROUP BY bs.match_id`).all(...matchIds);
  const out = {};
  for (const r of rows) out[r.matchId] = r.c;
  return out;
}

function mapSummaryRow(r) {
  return {
    id: r.id, sport: r.sport_key, sportName: r.sport_name, competition: r.competition_name,
    competitionId: r.competition_id, status: r.status,
    scheduledAt: r.scheduled_at,
    period: r.current_period, clockSeconds: r.clock_seconds, periodLength: r.period_length,
    homeScore: r.home_score, awayScore: r.away_score,
    home: { id: r.home_team_id, name: r.home_name, short: r.home_short, logo: r.home_logo, color: r.home_color },
    away: { id: r.away_team_id, name: r.away_name, short: r.away_short, logo: r.away_logo, color: r.away_color },
    primaryMarket: getPrimaryMarket(r.id),
    extraMarkets: getExtraMarkets(r.id),
  };
}

function mapSummaryRowsWithActivity(rows) {
  const counts = getRecentBetCounts(rows.map((r) => r.id));
  return rows.map((r) => ({ ...mapSummaryRow(r), recentBets: counts[r.id] || 0 }));
}

const SUMMARY_SELECT = `SELECT m.*, s.key AS sport_key, s.name AS sport_name,
    h.name AS home_name, h.short_name AS home_short, h.logo AS home_logo, h.color AS home_color,
    a.name AS away_name, a.short_name AS away_short, a.logo AS away_logo, a.color AS away_color,
    c.name AS competition_name, COALESCE(c.id, m.competition_id) AS competition_id
    FROM matches m JOIN sports s ON s.id = m.sport_id
    JOIN teams h ON h.id = m.home_team_id JOIN teams a ON a.id = m.away_team_id
    LEFT JOIN competitions c ON c.id = m.competition_id`;

export function getLiveSummaries() {
  const rows = db.prepare(`${SUMMARY_SELECT} WHERE m.status IN ('live','paused') ORDER BY m.id`).all();
  return mapSummaryRowsWithActivity(rows);
}

export function getUpcoming(limit = 40) {
  const rows = db.prepare(`${SUMMARY_SELECT} WHERE m.status = 'scheduled' ORDER BY m.scheduled_at ASC LIMIT ?`).all(limit);
  return mapSummaryRowsWithActivity(rows);
}

export function getMatchesBySport(sportKey, status = null, limit = 60) {
  const sport = getSportByKey(sportKey);
  if (!sport) return [];
  let sql = `${SUMMARY_SELECT} WHERE m.sport_id = ?`;
  const params = [sport.id];
  if (status) { sql += ' AND m.status = ?'; params.push(status); }
  sql += " ORDER BY (m.status IN ('live','paused')) DESC, m.scheduled_at ASC LIMIT ?";
  params.push(limit);
  return mapSummaryRowsWithActivity(db.prepare(sql).all(...params));
}

export function getLeaderboard(limit = 20) {
  return db.prepare(`SELECT u.id, u.username, w.balance_cents,
    (SELECT COUNT(*) FROM bets b WHERE b.user_id=u.id AND b.status='won') AS wins,
    (SELECT COUNT(*) FROM bets b WHERE b.user_id=u.id) AS total
    FROM users u JOIN wallets w ON w.user_id=u.id
    ORDER BY w.balance_cents DESC LIMIT ?`).all(limit);
}

export function searchTeams(q) {
  const like = `%${q}%`;
  const teams = db.prepare(`SELECT t.id, t.name, t.short_name, t.logo, t.color, s.key AS sport, t.strength
    FROM teams t JOIN sports s ON s.id=t.sport_id WHERE t.name LIKE ? OR t.short_name LIKE ? LIMIT 12`)
    .all(like, like);
  const competitions = db.prepare(`SELECT c.id, c.name, c.key, c.season, s.key AS sport
    FROM competitions c JOIN sports s ON s.id=c.sport_id WHERE c.name LIKE ? LIMIT 6`).all(like);
  const matches = db.prepare(`SELECT m.id, m.status, s.key AS sport,
      h.name AS home_name, h.short_name AS home_short, a.name AS away_name, a.short_name AS away_short
    FROM matches m JOIN teams h ON h.id=m.home_team_id JOIN teams a ON a.id=m.away_team_id
    JOIN sports s ON s.id=m.sport_id
    WHERE h.name LIKE ? OR a.name LIKE ? OR h.short_name LIKE ? OR a.short_name LIKE ?
    ORDER BY (m.status IN ('live','paused')) DESC, m.scheduled_at ASC LIMIT 10`).all(like, like, like, like);
  return { teams, competitions, matches };
}
