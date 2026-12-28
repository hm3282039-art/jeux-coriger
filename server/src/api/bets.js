// Betting API — placement, history, cashout. All financial logic is server-side.
import { Router } from 'express';
import { requireAuth } from '../auth/middleware.js';
import { placeBet, listBets, getBet, cashout, computeCashout } from '../betting/index.js';
import { getBalance } from '../wallet/index.js';

const router = Router();

router.post('/', requireAuth, (req, res) => {
  try {
    const body = req.body || {};
    let { selections, stakeCents, type } = body;
    if (!Array.isArray(selections) || selections.length === 0) return res.status(400).json({ error: 'aucune_selection' });
    if (!Number.isInteger(stakeCents) || stakeCents <= 0) return res.status(400).json({ error: 'mise_invalide' });
    type = type || (selections.length === 1 ? 'single' : 'combo');
    const balance = getBalance(req.user.id);
    if (stakeCents > balance) return res.status(400).json({ error: 'solde_insuffisant', balanceCents: balance });
    const result = placeBet(req.user.id, { selections, stakeCents, type });
    res.json({ ok: true, ...result, balanceCents: getBalance(req.user.id) });
  } catch (e) {
    const code = e.message === 'insufficient_funds' ? 400 : 400;
    res.status(code).json({ error: e.message, balanceCents: getBalance(req.user.id) });
  }
});

router.get('/', requireAuth, (req, res) => {
  const status = req.query.status || null;
  res.json(listBets(req.user.id, status, Number(req.query.limit) || 50));
});

router.get('/:id', requireAuth, (req, res) => {
  const bet = getBet(req.user.id, Number(req.params.id));
  if (!bet) return res.status(404).json({ error: 'introuvable' });
  res.json(bet);
});

router.get('/:id/cashout-preview', requireAuth, (req, res) => {
  res.json(computeCashout(req.user.id, Number(req.params.id)));
});

router.post('/:id/cashout', requireAuth, (req, res) => {
  try {
    const r = cashout(req.user.id, Number(req.params.id));
    res.json({ ok: true, ...r, balanceCents: getBalance(req.user.id) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;
