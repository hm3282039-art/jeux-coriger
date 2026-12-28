// Profile API — personal stats, wallet balance and transaction history.
import { Router } from 'express';
import db from '../db/index.js';
import { requireAuth } from '../auth/middleware.js';
import { getBalance, history } from '../wallet/index.js';

const router = Router();

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT id, username, role, created_at FROM users WHERE id = ?').get(req.user.id);
  const stats = computeStats(req.user.id);
  res.json({ user, balanceCents: getBalance(req.user.id), stats });
});

router.get('/transactions', requireAuth, (req, res) => {
  res.json(history(req.user.id, Number(req.query.limit) || 50));
});

function computeStats(userId) {
  const row = db.prepare(`SELECT
      COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END),0) AS pending,
      COALESCE(SUM(CASE WHEN status='won' THEN 1 ELSE 0 END),0) AS won,
      COALESCE(SUM(CASE WHEN status='lost' THEN 1 ELSE 0 END),0) AS lost,
      COALESCE(SUM(CASE WHEN status='cashed_out' THEN 1 ELSE 0 END),0) AS cashed,
      COALESCE(SUM(stake_cents),0) AS staked,
      COALESCE(SUM(CASE WHEN status='won' THEN potential_win_cents ELSE 0 END),0) AS returned
    FROM bets WHERE user_id = ?`).get(userId);
  const staked = row.staked || 0;
  const returned = row.returned || 0;
  return { ...row, staked, returned, profitCents: returned - staked };
}

export default router;
