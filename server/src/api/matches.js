// Matches API — public reads + admin lifecycle controls.
import { Router } from 'express';
import db from '../db/index.js';
import { requireAdmin } from '../auth/middleware.js';
import { getMatchDetail, getLiveSummaries, getUpcoming, getMatchesBySport, getSports, getCompetitions, getLeaderboard, searchTeams } from '../match/service.js';
import { getDataProvidersStatus } from '../data/providers/index.js';
import { logAudit } from '../admin/audit.js';

const router = Router();
let supervisor = null;
export function bindSupervisor(s) { supervisor = s; }

router.get('/data-status', (req, res) => res.json(getDataProvidersStatus()));
router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ teams: [], competitions: [], matches: [] });
  res.json(searchTeams(q));
});
router.get('/sports', (req, res) => res.json(getSports()));
router.get('/competitions', (req, res) => {
  const sportId = req.query.sportId ? Number(req.query.sportId) : null;
  res.json(getCompetitions(sportId));
});
router.get('/live', (req, res) => res.json(getLiveSummaries()));
router.get('/upcoming', (req, res) => res.json(getUpcoming(Number(req.query.limit) || 40)));
router.get('/leaderboard', (req, res) => res.json(getLeaderboard(Number(req.query.limit) || 20)));

router.get('/by-sport/:sport', (req, res) => {
  const status = req.query.status || null;
  res.json(getMatchesBySport(req.params.sport, status, Number(req.query.limit) || 60));
});

router.get('/:id', (req, res) => {
  const detail = getMatchDetail(Number(req.params.id));
  if (!detail) return res.status(404).json({ error: 'introuvable' });
  res.json(detail);
});

// ---- Admin-only lifecycle ----------------------------------------------------
router.post('/:id/start', requireAdmin, (req, res) => {
  try {
    const detail = supervisor.startMatch(Number(req.params.id));
    logAudit(req.user.id, 'match_start', 'match', Number(req.params.id));
    res.json(detail);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/:id/suspend', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare(`UPDATE matches SET status='suspended' WHERE id=?`).run(id);
  logAudit(req.user.id, 'match_suspend', 'match', id);
  res.json({ ok: true });
});

router.post('/:id/resume', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare(`UPDATE matches SET status='scheduled' WHERE id=? AND status='suspended'`).run(id);
  logAudit(req.user.id, 'match_resume', 'match', id);
  res.json({ ok: true });
});

export default router;
