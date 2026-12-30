// Admin API — protected. Every sensitive action is written to the audit log.
import { Router } from 'express';
import { requireAdmin } from '../auth/middleware.js';
import db from '../db/index.js';
import { generateCalendar } from '../data/calendar.js';
import { backfillPrematchMarkets } from '../match/setup.js';
import { logAudit, getAuditLog } from '../admin/audit.js';
import { adjust } from '../wallet/index.js';
import { oddsToProb } from '../odds/index.js';
import { CONFIG } from '../config.js';

const router = Router();
let supervisor = null;
export function bindSupervisor(s) { supervisor = s; }

// ---- Global stats -----------------------------------------------------------
router.get('/stats', requireAdmin, (req, res) => {
  const users = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const byStatus = db.prepare('SELECT status, COUNT(*) AS c FROM matches GROUP BY status').all();
  const bets = db.prepare(`SELECT COUNT(*) AS c, COALESCE(SUM(stake_cents),0) AS staked,
    COALESCE(SUM(CASE WHEN status='won' THEN potential_win_cents ELSE 0 END),0) AS paid
    FROM bets`).get();
  const wallets = db.prepare('SELECT COALESCE(SUM(balance_cents),0) AS total FROM wallets').get();
  res.json({ users, byStatus, bets, totalBalanceCents: wallets.total });
});

router.get('/audit', requireAdmin, (req, res) => res.json(getAuditLog(Number(req.query.limit) || 100)));
router.get('/users', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT u.id, u.username, u.role, u.created_at, w.balance_cents
    FROM users u JOIN wallets w ON w.user_id = u.id ORDER BY u.id`).all());
});
router.get('/tickets', requireAdmin, (req, res) => {
  const status = req.query.status || null;
  let sql = `SELECT b.*, u.username FROM bets b JOIN users u ON u.id=b.user_id`;
  const p = [];
  if (status) { sql += ' WHERE b.status = ?'; p.push(status); }
  sql += ' ORDER BY b.id DESC LIMIT 200';
  res.json(db.prepare(sql).all(...p));
});

// ---- Users: credit virtual funds --------------------------------------------
router.post('/users/:id/credit', requireAdmin, (req, res) => {
  const userId = Number(req.params.id);
  const amountCents = Number(req.body.amountCents);
  if (!Number.isInteger(amountCents) || amountCents === 0) return res.status(400).json({ error: 'montant_invalide' });
  try {
    const bal = adjust(userId, amountCents, 'bonus', 'admin_credit', null, req.body.note || 'Crédit admin');
    logAudit(req.user.id, 'user_credit', 'user', userId, { amountCents });
    res.json({ ok: true, balanceCents: bal });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ---- Simulation control -----------------------------------------------------
router.post('/simulation/pause', requireAdmin, (req, res) => { supervisor.adminPause(); logAudit(req.user.id, 'sim_pause'); res.json(supervisor.getStatus()); });
router.post('/simulation/resume', requireAdmin, (req, res) => { supervisor.adminResume(); logAudit(req.user.id, 'sim_resume'); res.json(supervisor.getStatus()); });
router.post('/simulation/force-run', requireAdmin, (req, res) => {
  const v = !!req.body.value;
  supervisor.setForceRun(v);
  logAudit(req.user.id, 'sim_force_run', null, null, { value: v });
  res.json(supervisor.getStatus());
});

// ---- Calendar ---------------------------------------------------------------
router.post('/generate-calendar', requireAdmin, (req, res) => {
  const n = generateCalendar({ perLeague: Number(req.body.perLeague) || 8, perKnockout: Number(req.body.perKnockout) || 8 });
  const markets = backfillPrematchMarkets();
  logAudit(req.user.id, 'calendar_generate', null, null, { scheduled: n });
  res.json({ ok: true, scheduled: n, marketsCreated: markets });
});

// ---- Competitions / Teams / Players -----------------------------------------
router.post('/competitions', requireAdmin, (req, res) => {
  const { sportKey, key, name, format, season } = req.body || {};
  const sport = db.prepare('SELECT id FROM sports WHERE key = ?').get(sportKey);
  if (!sport) return res.status(400).json({ error: 'sport_invalide' });
  const info = db.prepare('INSERT INTO competitions (sport_id, key, name, format, season) VALUES (?, ?, ?, ?, ?)')
    .run(sport.id, key, name, format || 'league', season || '2025-26');
  logAudit(req.user.id, 'competition_add', 'competition', Number(info.lastInsertRowid));
  res.json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.post('/teams', requireAdmin, (req, res) => {
  const { sportKey, name, short, city, country, logo, color, strength } = req.body || {};
  const sport = db.prepare('SELECT id FROM sports WHERE key = ?').get(sportKey);
  if (!sport) return res.status(400).json({ error: 'sport_invalide' });
  const info = db.prepare(`INSERT INTO teams (sport_id, name, short_name, city, country, logo, color, strength, home_advantage)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1.0)`)
    .run(sport.id, name, short, city || '', country || '', logo || '🏟️', color || '#888', Number(strength) || 50);
  logAudit(req.user.id, 'team_add', 'team', Number(info.lastInsertRowid));
  res.json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.post('/teams/:id/players', requireAdmin, (req, res) => {
  const teamId = Number(req.params.id);
  const { name, position, rating, form } = req.body || {};
  const team = db.prepare('SELECT sport_id FROM teams WHERE id = ?').get(teamId);
  if (!team) return res.status(404).json({ error: 'equipe_introuvable' });
  const pi = db.prepare('INSERT INTO players (sport_id, name, position, rating, form, injury_status) VALUES (?, ?, ?, ?, ?, ?)')
    .run(team.sport_id, name, position || '', Number(rating) || 50, Number(form) || 50, 'ok');
  const playerId = Number(pi.lastInsertRowid);
  db.prepare('INSERT INTO team_roster (team_id, player_id, shirt_number, is_starter) VALUES (?, ?, ?, 0)')
    .run(teamId, playerId, Number(req.body.shirt) || 0);
  logAudit(req.user.id, 'player_add', 'player', playerId);
  res.json({ ok: true, id: playerId });
});

// ---- Markets: suspend / odds control ----------------------------------------
router.post('/markets/:id/suspend', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare("UPDATE markets SET status='suspended' WHERE id=?").run(id);
  db.prepare('UPDATE market_selections SET suspended=1 WHERE market_id=?').run(id);
  logAudit(req.user.id, 'market_suspend', 'market', id);
  res.json({ ok: true });
});
router.post('/markets/:id/unsuspend', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare("UPDATE markets SET status='open' WHERE id=?").run(id);
  db.prepare('UPDATE market_selections SET suspended=0 WHERE market_id=?').run(id);
  logAudit(req.user.id, 'market_unsuspend', 'market', id);
  res.json({ ok: true });
});
router.post('/market-selections/:id/odds', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const odds = Number(req.body.odds);
  if (!odds || odds <= 1) return res.status(400).json({ error: 'cote_invalide' });
  const prob = oddsToProb(odds);
  db.prepare('UPDATE market_selections SET odds=?, probability=?, updated_at=? WHERE id=?')
    .run(odds, prob, new Date().toISOString(), id);
  logAudit(req.user.id, 'odds_override', 'selection', id, { odds });
  res.json({ ok: true, odds, probability: prob });
});

// ---- Correct a finished match (re-settle) -----------------------------------
router.post('/match/:id/settle', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  try {
    supervisor.reSettle(id);
    logAudit(req.user.id, 'match_resettle', 'match', id, { reason: req.body.reason || 'correction' });
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ---- Maintenance: SQLite backup (#87) & odds history pruning (#90) ----------
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __adminDir = path.dirname(fileURLToPath(import.meta.url));

router.post('/backup', requireAdmin, (req, res) => {
  try {
    const dir = path.resolve(__adminDir, '../../data/backups');
    fs.mkdirSync(dir, { recursive: true });
    const name = `oddscore-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
    const dest = path.join(dir, name);
    db.backup(dest)
      .then(() => {
        logAudit(req.user.id, 'db_backup', null, null, { file: name });
        res.json({ ok: true, file: name });
      })
      .catch((e) => res.status(500).json({ error: e.message }));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/prune-odds-history', requireAdmin, (req, res) => {
  const keep = Math.max(100, Number(req.body?.keep) || 5000);
  const info = db.prepare(`DELETE FROM odds_history WHERE id NOT IN (SELECT id FROM odds_history ORDER BY id DESC LIMIT ?)`).run(keep);
  logAudit(req.user.id, 'prune_odds_history', null, null, { deleted: info.changes });
  res.json({ ok: true, deleted: info.changes });
});

export default router;
