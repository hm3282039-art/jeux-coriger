// Virtual wallet (monnaie fictive en €, stockée en centimes).
// Toutes les opérations financières sont atomiques (transaction SQLite).
import db from '../db/index.js';
import { CONFIG } from '../config.js';

export function ensureWallet(userId) {
  db.prepare('INSERT OR IGNORE INTO wallets (user_id, balance_cents) VALUES (?, ?)')
    .run(userId, CONFIG.INITIAL_BALANCE_CENTS);
}

export function getBalance(userId) {
  ensureWallet(userId);
  const row = db.prepare('SELECT balance_cents FROM wallets WHERE user_id = ?').get(userId);
  return row.balance_cents;
}

export function getWallet(userId) {
  ensureWallet(userId);
  return db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId);
}

function logTx(userId, type, amountCents, balanceAfter, refType, refId, note) {
  db.prepare(`INSERT INTO wallet_transactions (user_id, type, amount_cents, balance_after_cents, ref_type, ref_id, note)
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(userId, type, amountCents, balanceAfter, refType || null, refId || null, note || null);
}

// Apply a balance change WITHOUT opening a transaction (caller manages the tx).
// Throws 'insufficient_funds' if the resulting balance would be negative.
export function applyAdjust(userId, amountCents, type, refType, refId, note) {
  ensureWallet(userId);
  const row = db.prepare('SELECT balance_cents FROM wallets WHERE user_id = ?').get(userId);
  const newBal = row.balance_cents + amountCents;
  if (newBal < 0) throw new Error('insufficient_funds');
  db.prepare('UPDATE wallets SET balance_cents = ?, updated_at = ? WHERE user_id = ?')
    .run(newBal, new Date().toISOString(), userId);
  logTx(userId, type, amountCents, newBal, refType, refId, note);
  return newBal;
}

// Standalone atomic adjustment (opens its own transaction).
export function adjust(userId, amountCents, type, refType, refId, note) {
  return db.transaction(() => applyAdjust(userId, amountCents, type, refType, refId, note))();
}

// Public balance snapshot (for profile / UI).
export function history(userId, limit = 50) {
  return db.prepare('SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY id DESC LIMIT ?')
    .all(userId, limit);
}
