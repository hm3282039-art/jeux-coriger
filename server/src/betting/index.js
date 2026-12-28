// Betting system: placement, settlement, cashout. All financial logic is
// server-side and atomic. Virtual currency only — no real money.
import db from '../db/index.js';
import { CONFIG } from '../config.js';
import { getEngine } from '../sports/index.js';
import { getBalance, applyAdjust } from '../wallet/index.js';
import { oddsToProb } from '../odds/index.js';

function getSportKey(sportId) {
  const r = db.prepare('SELECT key FROM sports WHERE id = ?').get(sportId);
  return r ? r.key : null;
}

// ---- Placement -------------------------------------------------------------
export function placeBet(userId, payload) {
  const { selections, stakeCents, type } = payload;
  if (!Array.isArray(selections) || selections.length === 0) throw new Error('no_selections');
  if (!Number.isInteger(stakeCents) || stakeCents <= 0) throw new Error('invalid_stake');

  return db.transaction(() => {
    const balance = getBalance(userId);
    if (stakeCents > balance) throw new Error('insufficient_funds');

    // Check for duplicate match in a single combo bet.
    const seenMatches = new Set();
    const rows = [];
    for (const s of selections) {
      if (seenMatches.has(s.matchId)) throw new Error('duplicate_match_selection');
      seenMatches.add(s.matchId);
      const m = db.prepare('SELECT * FROM matches WHERE id = ?').get(s.matchId);
      if (!m) throw new Error('invalid_match');
      const mk = db.prepare('SELECT * FROM markets WHERE id = ? AND match_id = ?').get(s.marketId, s.matchId);
      const sel = db.prepare('SELECT * FROM market_selections WHERE id = ? AND market_id = ?').get(s.selectionId, s.marketId);
      if (!mk || !sel) throw new Error('invalid_selection');
      if (mk.status !== 'open' || sel.suspended) throw new Error('market_closed');
      if (m.status === 'finished' || m.status === 'cancelled') throw new Error('match_closed');
      if (m.status === 'scheduled' && type === 'live') throw new Error('not_live_yet');
      rows.push({ m, mk, sel });
    }

    const totalOdds = rows.reduce((p, r) => p * r.sel.odds, 1);
    const potential = Math.round(stakeCents * totalOdds);

    const betId = db.prepare(
      `INSERT INTO bets (user_id, type, stake_cents, total_odds, potential_win_cents, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`
    ).run(userId, type, stakeCents, totalOdds, potential).lastInsertRowid;

    for (const r of rows) {
      db.prepare(
        `INSERT INTO bet_selections (bet_id, match_id, market_id, selection_id, label, odds_at_bet, outcome_key, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
      ).run(betId, r.m.id, r.mk.id, r.sel.id, r.sel.label, r.sel.odds, r.sel.outcome_key);
    }

    applyAdjust(userId, -stakeCents, 'stake', 'bet', betId, `Mise pari #${betId}`);

    return { betId: Number(betId), totalOdds, potentialWinCents: potential };
  })();
}

// ---- Settlement (called when a match finishes) ------------------------------
export function settleMatch(matchId) {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
  if (!match || match.status !== 'finished') return;
  const engine = getEngine(getSportKey(match.sport_id));
  if (!engine) return;
  const state = JSON.parse(match.state_json || '{}');

  const pending = db.prepare(
    `SELECT bs.*, mk.type AS mtype, mk.config AS mconfig
     FROM bet_selections bs JOIN markets mk ON mk.id = bs.market_id
     WHERE bs.match_id = ? AND bs.status = 'pending'`
  ).all(matchId);

  const betIds = new Set();
  db.transaction(() => {
    for (const sel of pending) {
      let res = 'lost';
      try { res = engine.evaluate(sel.mtype, sel.outcome_key, match, state); }
      catch { res = 'lost'; }
      if (!['won', 'lost', 'void', 'cashed'].includes(res)) res = 'lost';
      db.prepare('UPDATE bet_selections SET status = ? WHERE id = ?').run(res, sel.id);
      betIds.add(sel.bet_id);
    }
    for (const betId of betIds) settleBet(betId);
  })();
}

function settleBet(betId) {
  const bet = db.prepare('SELECT * FROM bets WHERE id = ?').get(betId);
  if (!bet || bet.status !== 'pending') return;
  const sels = db.prepare('SELECT * FROM bet_selections WHERE bet_id = ?').all(betId);
  const nonVoid = sels.filter((s) => s.status !== 'void');
  if (nonVoid.length === 0) {
    // Fully voided (e.g. all pushes) -> refund stake.
    db.prepare('UPDATE bets SET status = ?, settled_at = ? WHERE id = ?').run('cancelled', new Date().toISOString(), betId);
    applyAdjust(bet.user_id, bet.stake_cents, 'refund', 'bet', betId, `Remboursement pari #${betId}`);
    return;
  }
  const allWon = nonVoid.every((s) => s.status === 'won');
  const status = allWon ? 'won' : 'lost';
  db.prepare('UPDATE bets SET status = ?, settled_at = ? WHERE id = ?').run(status, new Date().toISOString(), betId);
  if (allWon) {
    applyAdjust(bet.user_id, bet.potential_win_cents, 'win', 'bet', betId, `Gain pari #${betId}`);
  }
}

// ---- Cashout (manual only) -------------------------------------------------
// Virtual cashout value derived from current implied probabilities vs the price
// paid, with a house margin. Never automatic.
export function computeCashout(userId, betId) {
  const bet = db.prepare('SELECT * FROM bets WHERE id = ?').get(betId);
  if (!bet || bet.user_id !== userId) return { available: false, reason: 'not_found' };
  if (bet.status !== 'pending') return { available: false, reason: 'not_pending' };

  const sels = db.prepare(
    `SELECT bs.*, m.status AS mstatus, m.sport_id
     FROM bet_selections bs JOIN matches m ON m.id = bs.match_id
     WHERE bs.bet_id = ?`
  ).all(betId);

  const live = sels.filter((s) => s.mstatus === 'live');
  if (live.length === 0) return { available: false, reason: 'no_live' };

  let pNowProduct = 1, p0Product = 1;
  for (const s of sels) {
    const p0 = oddsToProb(s.odds_at_bet);
    p0Product *= p0;
    let pNow;
    if (s.status === 'won') pNow = 1;
    else if (s.status === 'lost' || s.status === 'void') pNow = 0;
    else if (s.mstatus === 'live') {
      const sel = db.prepare('SELECT odds FROM market_selections WHERE id = ?').get(s.selection_id);
      const curOdds = sel ? sel.odds : s.odds_at_bet;
      pNow = oddsToProb(curOdds);
    } else {
      pNow = p0; // scheduled sub-match not started yet: frozen
    }
    pNowProduct *= pNow;
  }

  if (pNowProduct <= 0) return { available: false, reason: 'no_value' };

  let value = (bet.stake_cents * (pNowProduct / p0Product)) * (1 - CONFIG.CASHOUT_MARGIN);
  value = Math.round(value);
  value = Math.max(0, Math.min(value, bet.potential_win_cents));

  if (value <= 0) return { available: false, reason: 'no_value' };
  return { available: true, valueCents: value, potentialWinCents: bet.potential_win_cents };
}

export function cashout(userId, betId) {
  const preview = computeCashout(userId, betId);
  if (!preview.available) throw new Error(preview.reason || 'unavailable');

  return db.transaction(() => {
    // Re-check status inside the transaction (anti double-cashout).
    const bet = db.prepare('SELECT * FROM bets WHERE id = ?').get(betId);
    if (!bet || bet.user_id !== userId || bet.status !== 'pending') throw new Error('not_pending');

    const value = preview.valueCents;
    db.prepare('UPDATE bets SET status = ?, cashout_value_cents = ?, settled_at = ? WHERE id = ?')
      .run('cashed_out', value, new Date().toISOString(), betId);
    db.prepare('UPDATE bet_selections SET status = ? WHERE bet_id = ?').run('cashed', betId);
    applyAdjust(bet.user_id, value, 'cashout', 'bet', betId, `Cashout pari #${betId}`);
    return { valueCents: value };
  })();
}

// ---- Queries ---------------------------------------------------------------
export function listBets(userId, status = null, limit = 50) {
  const params = [userId];
  let sql = `SELECT * FROM bets WHERE user_id = ?`;
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY id DESC LIMIT ?';
  params.push(limit);
  const bets = db.prepare(sql).all(...params);
  return bets.map((b) => ({ ...b, selections: db.prepare('SELECT * FROM bet_selections WHERE bet_id = ?').all(b.id) }));
}

export function getBet(userId, betId) {
  const bet = db.prepare('SELECT * FROM bets WHERE id = ? AND user_id = ?').get(betId, userId);
  if (!bet) return null;
  return { ...bet, selections: db.prepare('SELECT * FROM bet_selections WHERE bet_id = ?').all(betId) };
}
