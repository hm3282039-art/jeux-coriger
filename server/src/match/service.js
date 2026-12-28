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
  if (sportId) return db.prepare('SELECT * FROM competitions WHERE sport_id = ? ORDER BY name').all(sportId);
  return db.prepare('SELECT * FROM competitions ORDER BY sport_id, name').all();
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

  return {
    match: {
      id: match.id, sport: sport.key, sportName: sport.name, competition: competition?.name,
      status: match.status, scheduledAt: match.scheduled_at, startedAt: match.started_at,
      finishedAt: match.finished_at, currentPeriod: match.current_period,
      clockSeconds: match.clock_seconds, periodLength: match.period_length,
      homeScore: match.home_score, awayScore: match.away_score,
      probabilities: JSON.parse(match.probabilities_json || '{}'),
    },
    home, away, markets, lineups, events, state, summary, oddsHistory,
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

export function getLiveSummaries() {
  const rows = db.prepare(`SELECT m.*, s.key AS sport_key, s.name AS sport_name,
    h.name AS home_name, h.short_name AS home_short, h.logo AS home_logo, h.color AS home_color,
    a.name AS away_name, a.short_name AS away_short, a.logo AS away_logo, a.color AS away_color,
    c.name AS competition_name
    FROM matches m JOIN sports s ON s.id = m.sport_id
    JOIN teams h ON h.id = m.home_team_id JOIN teams a ON a.id = m.away_team_id
    LEFT JOIN competitions c ON c.id = m.competition_id
    WHERE m.status IN ('live','paused') ORDER BY m.id`).all();
  return rows.map((r) => ({
    id: r.id, sport: r.sport_key, sportName: r.sport_name, competition: r.competition_name, status: r.status,
    period: r.current_period, clockSeconds: r.clock_seconds, periodLength: r.period_length,
    homeScore: r.home_score, awayScore: r.away_score,
    home: { id: r.home_team_id, name: r.home_name, short: r.home_short, logo: r.home_logo, color: r.home_color },
    away: { id: r.away_team_id, name: r.away_name, short: r.away_short, logo: r.away_logo, color: r.away_color },
    primaryMarket: getPrimaryMarket(r.id),
  }));
}

export function getUpcoming(limit = 40) {
  const rows = db.prepare(`SELECT m.*, s.key AS sport_key, s.name AS sport_name,
    h.name AS home_name, h.short_name AS home_short, h.logo AS home_logo, h.color AS home_color,
    a.name AS away_name, a.short_name AS away_short, a.logo AS away_logo, a.color AS away_color,
    c.name AS competition_name
    FROM matches m JOIN sports s ON s.id = m.sport_id
    JOIN teams h ON h.id = m.home_team_id JOIN teams a ON a.id = m.away_team_id
    LEFT JOIN competitions c ON c.id = m.competition_id
    WHERE m.status = 'scheduled' ORDER BY m.scheduled_at ASC LIMIT ?`).all(limit);
  return rows.map((r) => ({
    id: r.id, sport: r.sport_key, sportName: r.sport_name, competition: r.competition_name,
    scheduledAt: r.scheduled_at, homeScore: r.home_score, awayScore: r.away_score,
    home: { id: r.home_team_id, name: r.home_name, short: r.home_short, logo: r.home_logo, color: r.home_color },
    away: { id: r.away_team_id, name: r.away_name, short: r.away_short, logo: r.away_logo, color: r.away_color },
    primaryMarket: getPrimaryMarket(r.id),
  }));
}

export function getMatchesBySport(sportKey, status = null, limit = 60) {
  const sport = getSportByKey(sportKey);
  if (!sport) return [];
  let sql = `SELECT m.id, m.status, m.home_score, m.away_score, m.current_period, m.clock_seconds,
    h.short_name AS home_short, h.logo AS home_logo, a.short_name AS away_short, a.logo AS away_logo,
    m.scheduled_at FROM matches m JOIN teams h ON h.id=m.home_team_id JOIN teams a ON a.id=m.away_team_id
    WHERE m.sport_id = ?`;
  const params = [sport.id];
  if (status) { sql += ' AND m.status = ?'; params.push(status); }
  sql += ' ORDER BY (m.status=\'live\') DESC, m.scheduled_at ASC LIMIT ?';
  params.push(limit);
  return db.prepare(sql).all(...params);
}

export function getLeaderboard(limit = 20) {
  return db.prepare(`SELECT u.id, u.username, w.balance_cents,
    (SELECT COUNT(*) FROM bets b WHERE b.user_id=u.id AND b.status='won') AS wins,
    (SELECT COUNT(*) FROM bets b WHERE b.user_id=u.id) AS total
    FROM users u JOIN wallets w ON w.user_id=u.id
    ORDER BY w.balance_cents DESC LIMIT ?`).all(limit);
}

export function searchTeams(q) {
  return db.prepare(`SELECT t.id, t.name, t.short_name, t.logo, s.key AS sport, t.strength
    FROM teams t JOIN sports s ON s.id=t.sport_id WHERE t.name LIKE ? OR t.short_name LIKE ? LIMIT 20`)
    .all(`%${q}%`, `%${q}%`);
}
