// Auth API — registration, login, profile. Passwords hashed server-side; the
// client never asserts identity beyond a signed JWT it cannot forge.
import { Router } from 'express';
import db from '../db/index.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { signToken } from '../auth/jwt.js';
import { requireAuth } from '../auth/middleware.js';
import { getBalance } from '../wallet/index.js';
import { CONFIG } from '../config.js';
import { rateLimit } from '../auth/rateLimit.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 60_000, max: 30 });

router.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ error: 'username_et_password_requis' });
    if (username.length < 3) return res.status(400).json({ error: 'pseudo_trop_court' });
    if (password.length < 4) return res.status(400).json({ error: 'mot_de_passe_trop_court' });
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (exists) return res.status(409).json({ error: 'pseudo_indisponible' });
    const hash = await hashPassword(password);
    const info = db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run(username, hash, 'user');
    const userId = info.lastInsertRowid;
    db.prepare('INSERT INTO wallets (user_id, balance_cents) VALUES (?, ?)').run(userId, CONFIG.INITIAL_BALANCE_CENTS);
    const token = signToken({ id: Number(userId), username, role: 'user' });
    res.json({ token, user: { id: Number(userId), username, role: 'user', balanceCents: CONFIG.INITIAL_BALANCE_CENTS } });
  } catch (e) {
    res.status(500).json({ error: 'erreur_interne' });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: 'identifiants_invalides' });
    }
    if (!user.is_active) return res.status(403).json({ error: 'compte_desactive' });
    const token = signToken({ id: user.id, username: user.username, role: user.role });
    res.json({ token, user: { id: user.id, username: user.username, role: user.role, balanceCents: getBalance(user.id) } });
  } catch (e) {
    res.status(500).json({ error: 'erreur_interne' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT id, username, role, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'introuvable' });
  res.json({ user: { id: user.id, username: user.username, role: user.role, createdAt: user.created_at }, balanceCents: getBalance(user.id) });
});

export default router;
