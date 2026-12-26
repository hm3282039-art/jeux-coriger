// Logique des paris : validation, cotes figées au moment du pari, règlement.
// Monnaie virtuelle uniquement.

import { SELECTIONS, settleSelection, round2 } from './markets.js';

export const STARTING_BALANCE = 1000;
export const MAX_LEGS = 8;
export const MAX_COMBO_ODDS = 500;
export const MAX_STAKE = 10000;

export class BetError extends Error {}

export function createWallet(balance = STARTING_BALANCE) {
  return { balance, bets: [], seq: 0 };
}

/**
 * Place un pari simple (1 choix) ou un combiné (2 à MAX_LEGS matchs différents).
 * legsInput : [{ matchId, selection }]. Les cotes sont lues sur les matchs au moment du pari.
 */
export function placeBet(wallet, matches, legsInput, stakeInput, now = Date.now()) {
  const stake = Number(stakeInput);
  if (!Number.isInteger(stake) || stake < 1) throw new BetError('La mise doit être un nombre entier positif.');
  if (stake > MAX_STAKE) throw new BetError(`Mise maximale : ${MAX_STAKE} coins.`);
  if (stake > wallet.balance) throw new BetError('Solde insuffisant.');
  if (!legsInput.length) throw new BetError('Ajoute au moins une cote au ticket.');
  if (legsInput.length > MAX_LEGS) throw new BetError(`Un combiné ne peut pas dépasser ${MAX_LEGS} matchs.`);

  const seen = new Set();
  const legs = legsInput.map(({ matchId, selection }) => {
    const sel = SELECTIONS[selection];
    if (!sel) throw new BetError('Sélection inconnue.');
    if (seen.has(matchId)) throw new BetError('Un seul choix par match dans un combiné.');
    seen.add(matchId);

    const match = matches.find((m) => m.id === matchId);
    if (!match || match.status === 'finished') throw new BetError("Ce match n'accepte plus de paris.");
    const odds = match.odds[selection];
    if (!(odds >= 1)) throw new BetError('Cote indisponible.');

    return {
      matchId,
      selection,
      odds,
      matchLabel: `${match.home.name} – ${match.away.name}`,
      selectionLabel: `${sel.market} : ${sel.label}`,
      result: null,
    };
  });

  const odds = legs.length === 1 ? legs[0].odds : round2(legs.reduce((p, l) => p * l.odds, 1));
  if (odds > MAX_COMBO_ODDS) throw new BetError(`Cote combinée trop élevée (maximum ${MAX_COMBO_ODDS}).`);

  wallet.seq += 1;
  wallet.balance = round2(wallet.balance - stake);
  const bet = {
    id: `b${wallet.seq}`,
    type: legs.length > 1 ? 'combo' : 'single',
    legs,
    stake,
    odds,
    potential: round2(stake * odds),
    status: 'open',
    placedAt: now,
    settledAt: null,
    payout: 0,
  };
  wallet.bets.unshift(bet);
  return bet;
}

/** Règle les jambes d'un match terminé. Retourne les paris qui viennent d'être clos. */
export function settleFinishedMatch(wallet, match, now = Date.now()) {
  const closed = [];
  for (const bet of wallet.bets) {
    if (bet.status !== 'open') continue;
    let touched = false;
    for (const leg of bet.legs) {
      if (leg.matchId !== match.id || leg.result !== null) continue;
      leg.result = settleSelection(leg.selection, match.score.home, match.score.away) ? 'won' : 'lost';
      touched = true;
    }
    if (!touched) continue;

    if (bet.legs.some((l) => l.result === 'lost')) {
      bet.status = 'lost';
      bet.settledAt = now;
      closed.push(bet);
    } else if (bet.legs.every((l) => l.result === 'won')) {
      bet.status = 'won';
      bet.payout = bet.potential;
      bet.settledAt = now;
      wallet.balance = round2(wallet.balance + bet.payout);
      closed.push(bet);
    }
  }
  return closed;
}

/** Rembourse les paris dont une jambe ne peut plus être réglée (match introuvable). */
export function refundMissing(wallet, matches, now = Date.now()) {
  const ids = new Set(matches.map((m) => m.id));
  const refunded = [];
  for (const bet of wallet.bets) {
    if (bet.status !== 'open') continue;
    if (bet.legs.some((l) => l.result === null && !ids.has(l.matchId))) {
      bet.status = 'void';
      bet.payout = bet.stake;
      bet.settledAt = now;
      wallet.balance = round2(wallet.balance + bet.stake);
      refunded.push(bet);
    }
  }
  return refunded;
}

export function summarize(wallet) {
  let settledStake = 0;
  let returned = 0;
  let won = 0;
  let lost = 0;
  let open = 0;
  for (const bet of wallet.bets) {
    if (bet.status === 'open') {
      open += 1;
      continue;
    }
    if (bet.status === 'void') continue;
    settledStake += bet.stake;
    if (bet.status === 'won') {
      won += 1;
      returned += bet.payout;
    } else {
      lost += 1;
    }
  }
  return {
    open,
    won,
    lost,
    profit: round2(returned - settledStake),
    settledStake: round2(settledStake),
    returned: round2(returned),
    winRate: won + lost ? Math.round((100 * won) / (won + lost)) : 0,
  };
}
