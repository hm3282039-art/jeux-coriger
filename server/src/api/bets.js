// Betting API — placement, history, cashout. All financial logic is server-side.
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/middleware.js';
import { placeBet, listBets, getBet, cashout, computeCashout } from '../betting/index.js';
import { getBalance } from '../wallet/index.js';

const router = Router();
const idempotencyCache = new Map(); // userId:key -> response

const betSchema = z.object({
  type: z.enum(['single', 'combo', 'live']).optional(),
  stakeCents: z.number().int().positive(),
  selections: z.array(z.object({
    matchId: z.number().int().positive(),
    marketId: z.number().int().positive(),
    selectionId: z.number().int().positive(),
  })).min(1).max(20),
});

router.post('/', requireAuth, (req, res) => {
  try {
    const idemKey = req.headers['idempotency-key'];
    const cacheKey = idemKey ? `${req.user.id}:${String(idemKey)}` : null;
    if (cacheKey && idempotencyCache.has(cacheKey)) {
      return res.json(idempotencyCache.get(cacheKey));
    }

    const parsed = betSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'requete_invalide', details: parsed.error.issues });
    }
    let { selections, stakeCents, type } = parsed.data;
    type = type || (selections.length === 1 ? 'single' : 'combo');
    const balance = getBalance(req.user.id);
    if (stakeCents > balance) return res.status(400).json({ error: 'solde_insuffisant', balanceCents: balance });
    const result = placeBet(req.user.id, { selections, stakeCents, type });
    const payload = { ok: true, ...result, balanceCents: getBalance(req.user.id) };
    if (cacheKey) {
      idempotencyCache.set(cacheKey, payload);
      setTimeout(() => idempotencyCache.delete(cacheKey), 5 * 60_000);
    }
    res.json(payload);
  } catch (e) {
    res.status(400).json({ error: e.message, balanceCents: getBalance(req.user.id) });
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
