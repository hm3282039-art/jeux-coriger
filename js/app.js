// Interface BetLive : rendu DOM, ticket de pari, onglets et boucle de simulation.

import { LEAGUES } from './data/leagues.js';
import { createGame, seedMatchday, tick } from './core/engine.js';
import { SELECTIONS, MARKET_ROWS, round2 } from './core/markets.js';
import {
  createWallet, placeBet, settleFinishedMatch, refundMissing, summarize,
  BetError, MAX_LEGS, MAX_COMBO_ODDS, MAX_STAKE,
} from './core/betting.js';
import { crestSvg } from './core/crest.js';
import { saveGame, loadGame, clearGame } from './core/store.js';

const BASE_TICK_MS = 1000;
const SPEEDS = [0.5, 1, 2, 4];
const MAX_CATCH_UP = 300;   // ticks rejoués au retour sur la page (plafonné)
const MAX_SLIP_LEGS = 12;   // en mode simple
const FEED_MAX = 60;
const SAVE_EVERY = 5;

const $ = (sel, root = document) => root.querySelector(sel);
const fmt = (n) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const keyOf = (matchId, selection) => `${matchId}|${selection}`;
const idNum = (m) => parseInt(m.id.slice(1), 10);

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

let game;
let wallet;
let speed = 1;
let timer = null;
let tickCount = 0;
let filter = 'ALL';
const slip = { mode: 'single', legs: [], stakes: {}, comboStake: '' };
const cards = new Map();

/* ------------------------------------------------------------------ */
/* Persistance                                                         */
/* ------------------------------------------------------------------ */

function persist() {
  try {
    saveGame(localStorage, { matches: game.matches, seq: game.seq, wallet });
  } catch {
    // stockage indisponible (mode privé, quota) : le jeu continue sans sauvegarde
  }
}

function findMatch(id) {
  return game.matches.find((m) => m.id === id);
}

function legOdds(leg) {
  const m = findMatch(leg.matchId);
  return m ? m.odds[leg.selection] : 0;
}

/* ------------------------------------------------------------------ */
/* Boucle de simulation                                                */
/* ------------------------------------------------------------------ */

function step() {
  applyResult(tick(game), false);
  syncCards();
  updateSlipOdds();
  tickCount += 1;
  if (tickCount % SAVE_EVERY === 0) persist();
  timer = setTimeout(step, BASE_TICK_MS / speed);
}

function applyResult(res, silent) {
  if (!silent) for (const ev of res.events) addFeed(ev);

  if (res.finished.length) {
    for (const m of res.finished) {
      for (const bet of settleFinishedMatch(wallet, m)) {
        if (silent) continue;
        if (bet.status === 'won') toast('success', `Pari gagnant ! +${fmt(bet.payout)} coins`);
        else toast('error', `Pari perdu (${fmt(bet.stake)} coins)`);
      }
    }
    renderBets();
    renderResults();
    updateBalance();
    persist();
  }

  // Retire du ticket les matchs terminés
  const active = new Set(game.matches.filter((m) => m.status !== 'finished').map((m) => m.id));
  const before = slip.legs.length;
  slip.legs = slip.legs.filter((l) => active.has(l.matchId));
  if (slip.legs.length !== before) {
    renderSlip();
    syncSelectedMarks();
  }
}

function setSpeed(value) {
  speed = value;
  document.querySelectorAll('[data-speed]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.speed) === value);
  });
  clearTimeout(timer);
  timer = setTimeout(step, BASE_TICK_MS / speed);
}

/* ------------------------------------------------------------------ */
/* Fil d'événements                                                    */
/* ------------------------------------------------------------------ */

function addFeed(ev) {
  const list = $('#feed');
  const li = el('li', `ev ev-${ev.type}`);
  li.append(el('span', 'ev-min', `${ev.minute}'`), el('span', 'ev-match', ev.label), el('span', 'ev-text', ev.text));
  list.prepend(li);
  while (list.children.length > FEED_MAX) list.lastElementChild.remove();
}

/* ------------------------------------------------------------------ */
/* Championnats et cartes de match                                     */
/* ------------------------------------------------------------------ */

function renderLeagueNav() {
  const nav = $('#leagues');
  nav.replaceChildren();
  const options = [{ id: 'ALL', name: 'Tous les championnats' }, ...LEAGUES.map((l) => ({ id: l.id, name: l.name }))];
  for (const opt of options) {
    const b = el('button', opt.id === filter ? 'chip active' : 'chip', opt.name);
    b.type = 'button';
    b.dataset.league = opt.id;
    b.addEventListener('click', () => {
      filter = opt.id;
      for (const r of cards.values()) r.el.remove();
      cards.clear();
      renderLeagueNav();
      syncCards();
    });
    nav.append(b);
  }
}

function createCard(m) {
  const root = el('article', 'match');
  root.dataset.id = m.id;

  const head = el('div', 'm-head');
  head.append(el('span', 'league-tag', m.leagueName));
  const status = el('span', 'status');
  head.append(status);

  const body = el('div', 'm-body');
  const home = el('div', 'team home');
  const homeCrest = el('span', 'crest');
  homeCrest.innerHTML = crestSvg(m.home);
  home.append(homeCrest, el('span', 'tname', m.home.name));

  const score = el('div', 'score');
  const sh = el('span', 'sh', '0');
  const sa = el('span', 'sa', '0');
  score.append(sh, el('span', 'sep', '–'), sa);

  const away = el('div', 'team away');
  const awayCrest = el('span', 'crest');
  awayCrest.innerHTML = crestSvg(m.away);
  away.append(el('span', 'tname', m.away.name), awayCrest);
  body.append(home, score, away);

  const markets = el('div', 'markets');
  const odds = {};
  for (const row of MARKET_ROWS) {
    const line = el('div', 'mrow');
    line.append(el('span', 'ml', row.name));
    const btns = el('div', 'btns');
    for (const key of row.keys) {
      const b = el('button', 'odd');
      b.type = 'button';
      b.dataset.key = key;
      b.title = `${SELECTIONS[key].market} · ${SELECTIONS[key].label}`;
      const ov = el('span', 'ov', '–');
      b.append(el('span', 'ol', SELECTIONS[key].short), ov);
      b.addEventListener('click', () => toggleSelection(m.id, key));
      btns.append(b);
      odds[key] = { btn: b, ov, shown: undefined };
    }
    line.append(btns);
    markets.append(line);
  }

  const last = el('div', 'last-event');
  root.append(head, body, markets, last);
  return { el: root, status, sh, sa, last, odds };
}

function flash(node, dir) {
  node.classList.remove('up', 'down');
  void node.offsetWidth; // redémarre l'animation
  node.classList.add(dir);
}

function bumpScore(node, value) {
  node.textContent = String(value);
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
  setTimeout(() => node.classList.remove('bump'), 1200);
}

function updateCard(r, m) {
  if (m.status === 'live') {
    r.status.textContent = `${m.minute}'`;
    r.status.className = 'status live';
  } else {
    r.status.textContent = `Coup d'envoi dans ${m.countdown}s`;
    r.status.className = 'status upcoming';
  }
  if (r.sh.textContent !== String(m.score.home)) bumpScore(r.sh, m.score.home);
  if (r.sa.textContent !== String(m.score.away)) bumpScore(r.sa, m.score.away);
  const lastEvent = m.events.filter((e) => e.type !== 'shot').at(-1);
  r.last.textContent = lastEvent ? lastEvent.text : '';

  for (const key of Object.keys(r.odds)) {
    const o = r.odds[key];
    const v = m.odds[key];
    if (v === undefined) continue;
    if (o.shown !== undefined && v !== o.shown) flash(o.btn, v > o.shown ? 'up' : 'down');
    o.shown = v;
    o.ov.textContent = v.toFixed(2);
    o.btn.classList.toggle('selected', slip.legs.some((l) => l.matchId === m.id && l.selection === key));
  }
}

function syncCards() {
  const order = (m) => (m.status === 'live' ? 0 : 1);
  const list = game.matches
    .filter((m) => m.status !== 'finished' && (filter === 'ALL' || m.leagueId === filter))
    .sort((a, b) => order(a) - order(b) || (a.countdown ?? 0) - (b.countdown ?? 0) || idNum(a) - idNum(b));

  const wanted = new Set(list.map((m) => m.id));
  for (const [id, r] of cards) {
    if (!wanted.has(id)) {
      r.el.remove();
      cards.delete(id);
    }
  }

  const grid = $('#matchGrid');
  list.forEach((m, i) => {
    let r = cards.get(m.id);
    if (!r) {
      r = createCard(m);
      cards.set(m.id, r);
    }
    updateCard(r, m);
    if (grid.children[i] !== r.el) grid.insertBefore(r.el, grid.children[i] || null);
  });
  $('#emptyMatches').hidden = list.length > 0;
}

function syncSelectedMarks() {
  for (const [id, r] of cards) {
    for (const key of Object.keys(r.odds)) {
      r.odds[key].btn.classList.toggle('selected', slip.legs.some((l) => l.matchId === id && l.selection === key));
      r.odds[key].btn.setAttribute('aria-pressed', String(slip.legs.some((l) => l.matchId === id && l.selection === key)));
    }
  }
}

/* ------------------------------------------------------------------ */
/* Ticket de pari                                                      */
/* ------------------------------------------------------------------ */

function toggleSelection(matchId, selection) {
  const m = findMatch(matchId);
  if (!m || m.status === 'finished') return;

  const idx = slip.legs.findIndex((l) => l.matchId === matchId && l.selection === selection);
  if (idx >= 0) {
    slip.legs.splice(idx, 1);
  } else {
    if (slip.mode === 'combo') {
      const sameMatch = slip.legs.findIndex((l) => l.matchId === matchId);
      if (sameMatch >= 0) {
        slip.legs.splice(sameMatch, 1);
        toast('info', 'Un seul choix par match dans un combiné : le choix précédent a été remplacé.');
      }
      if (slip.legs.length >= MAX_LEGS) {
        toast('error', `Un combiné ne peut pas dépasser ${MAX_LEGS} matchs.`);
        return;
      }
    } else if (slip.legs.length >= MAX_SLIP_LEGS) {
      toast('error', `Maximum ${MAX_SLIP_LEGS} sélections dans le ticket.`);
      return;
    }
    slip.legs.push({ matchId, selection });
  }
  renderSlip();
  syncSelectedMarks();
}

function removeLeg(matchId, selection) {
  slip.legs = slip.legs.filter((l) => !(l.matchId === matchId && l.selection === selection));
  delete slip.stakes[keyOf(matchId, selection)];
  renderSlip();
  syncSelectedMarks();
}

function setMode(mode) {
  slip.mode = mode;
  if (mode === 'combo') {
    // un seul choix par match : on garde le dernier pour chaque match
    const seen = new Set();
    slip.legs = slip.legs.reverse().filter((l) => (seen.has(l.matchId) ? false : (seen.add(l.matchId), true))).reverse();
    if (slip.legs.length > MAX_LEGS) slip.legs = slip.legs.slice(-MAX_LEGS);
  }
  $('#modeSingle').classList.toggle('active', mode === 'single');
  $('#modeCombo').classList.toggle('active', mode === 'combo');
  $('#modeSingle').setAttribute('aria-pressed', String(mode === 'single'));
  $('#modeCombo').setAttribute('aria-pressed', String(mode === 'combo'));
  $('#comboBox').hidden = mode !== 'combo';
  renderSlip();
  syncSelectedMarks();
}

function renderSlip() {
  const box = $('#legs');
  box.replaceChildren();

  if (!slip.legs.length) {
    box.append(el('p', 'muted', 'Clique sur une cote pour l’ajouter au ticket.'));
  }

  for (const leg of slip.legs) {
    const m = findMatch(leg.matchId);
    if (!m) continue;
    const sel = SELECTIONS[leg.selection];
    const k = keyOf(leg.matchId, leg.selection);

    const row = el('div', 'leg');
    row.dataset.match = leg.matchId;
    row.dataset.key = leg.selection;

    const top = el('div', 'leg-top');
    const text = el('div');
    text.append(el('div', 'leg-match', `${m.home.name} – ${m.away.name}`), el('div', 'leg-sel', `${sel.market} · ${sel.label}`));
    const right = el('div', 'leg-right');
    right.append(el('span', 'lo', m.odds[leg.selection].toFixed(2)));
    const remove = el('button', 'x', '×');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Retirer du ticket');
    remove.addEventListener('click', () => removeLeg(leg.matchId, leg.selection));
    right.append(remove);
    top.append(text, right);
    row.append(top);

    if (slip.mode === 'single') {
      const input = el('input', 'leg-stake');
      input.type = 'number';
      input.min = '1';
      input.step = '1';
      input.inputMode = 'numeric';
      input.placeholder = 'Mise';
      input.value = slip.stakes[k] ?? '';
      input.addEventListener('input', () => {
        slip.stakes[k] = input.value;
        updateTotals();
      });
      row.append(input);
    }
    box.append(row);
  }

  $('#comboStake').value = slip.comboStake;
  updateTotals();
}

function updateSlipOdds() {
  for (const row of $('#legs').querySelectorAll('.leg')) {
    const m = findMatch(row.dataset.match);
    if (!m) continue;
    const lo = row.querySelector('.lo');
    const v = m.odds[row.dataset.key];
    if (v === undefined) continue;
    const text = v.toFixed(2);
    if (lo.textContent !== text) {
      if (lo.dataset.v) flash(lo, Number(text) > Number(lo.dataset.v) ? 'up' : 'down');
      lo.textContent = text;
      lo.dataset.v = text;
    }
  }
  updateTotals();
}

function updateTotals() {
  const combo = slip.mode === 'combo';
  let stake = 0;
  let potential = 0;
  let oddsText = '—';
  let hint = '';
  let blocked = false;

  if (combo) {
    stake = Number(slip.comboStake) || 0;
    const product = round2(slip.legs.reduce((p, l) => p * legOdds(l), 1));
    if (slip.legs.length) oddsText = product.toFixed(2);
    potential = round2(stake * product);
    if (slip.legs.length && slip.legs.length < 2) hint = 'Ajoute au moins 2 matchs pour un combiné.';
    if (product > MAX_COMBO_ODDS) {
      hint = `Cote combinée trop élevée (max ${MAX_COMBO_ODDS}).`;
      blocked = true;
    }
    if (slip.legs.length < 2) blocked = true;
  } else {
    for (const leg of slip.legs) {
      const s = Number(slip.stakes[keyOf(leg.matchId, leg.selection)]) || 0;
      stake += s;
      potential += s * legOdds(leg);
    }
    potential = round2(potential);
    if (slip.legs.length === 1) oddsText = legOdds(slip.legs[0]).toFixed(2);
  }

  if (stake > wallet.balance) {
    hint = 'Solde insuffisant pour cette mise.';
    blocked = true;
  } else if (stake > MAX_STAKE) {
    hint = `Mise maximale : ${fmt(MAX_STAKE)} coins.`;
    blocked = true;
  }

  $('#totalStake').textContent = fmt(stake);
  $('#totalOdds').textContent = oddsText;
  $('#totalPotential').textContent = fmt(potential);
  $('#slipHint').textContent = hint;

  const btn = $('#placeBtn');
  btn.disabled = !slip.legs.length || stake <= 0 || blocked;
  btn.textContent = stake > 0 ? `Parier ${fmt(stake)} coins` : 'Parier';
}

function placeAll() {
  const now = Date.now();
  try {
    if (slip.mode === 'combo') {
      const bet = placeBet(wallet, game.matches, slip.legs, slip.comboStake, now);
      toast('success', `Combiné placé · cote ${bet.odds.toFixed(2)} · gain possible ${fmt(bet.potential)}`);
      slip.legs = [];
      slip.comboStake = '';
    } else {
      let placed = 0;
      const pending = [];
      for (const leg of slip.legs) {
        const k = keyOf(leg.matchId, leg.selection);
        try {
          placeBet(wallet, game.matches, [leg], slip.stakes[k], now);
          placed += 1;
          delete slip.stakes[k];
        } catch (err) {
          if (!(err instanceof BetError)) throw err;
          toast('error', err.message);
          pending.push(leg);
        }
      }
      slip.legs = pending;
      if (placed) toast('success', `${placed} pari${placed > 1 ? 's' : ''} placé${placed > 1 ? 's' : ''}`);
    }
  } catch (err) {
    if (err instanceof BetError) toast('error', err.message);
    else throw err;
  }
  persist();
  renderSlip();
  syncSelectedMarks();
  renderBets();
  updateBalance();
}

function applyQuickStake(value) {
  if (slip.mode === 'combo') {
    slip.comboStake = String(value);
  } else {
    for (const leg of slip.legs) slip.stakes[keyOf(leg.matchId, leg.selection)] = String(value);
  }
  renderSlip();
}

/* ------------------------------------------------------------------ */
/* Mes paris et résultats                                              */
/* ------------------------------------------------------------------ */

const STATUS_LABEL = { open: 'En cours', won: 'Gagné', lost: 'Perdu', void: 'Remboursé' };

function stat(label, value, cls = '') {
  const d = el('div', `stat ${cls}`.trim());
  d.append(el('span', 'stat-v', String(value)), el('span', 'stat-l', label));
  return d;
}

function betCard(bet) {
  const card = el('article', `bet ${bet.status}`);
  const head = el('div', 'bet-head');
  head.append(
    el('strong', '', bet.type === 'combo' ? `Combiné · ${bet.legs.length} matchs` : 'Pari simple'),
    el('span', `badge ${bet.status}`, STATUS_LABEL[bet.status]),
  );
  card.append(head);

  for (const leg of bet.legs) {
    const mark = leg.result === 'won' ? '✓' : leg.result === 'lost' ? '✗' : '•';
    const row = el('div', `bet-leg ${leg.result ?? ''}`.trim());
    row.append(
      el('span', 'mark', mark),
      el('span', 'bl-text', `${leg.matchLabel} — ${leg.selectionLabel}`),
      el('span', 'bl-odds', leg.odds.toFixed(2)),
    );
    card.append(row);
  }

  const foot = el('div', 'bet-foot');
  const tail = bet.status === 'won' ? `Gain : ${fmt(bet.payout)}`
    : bet.status === 'open' ? `Gain possible : ${fmt(bet.potential)}`
      : bet.status === 'void' ? 'Mise remboursée'
        : 'Mise perdue';
  foot.append(el('span', '', `Mise ${fmt(bet.stake)} · Cote ${bet.odds.toFixed(2)}`), el('span', '', tail));
  card.append(foot);
  return card;
}

function renderBets() {
  const s = summarize(wallet);
  $('#openCount').textContent = s.open ? String(s.open) : '';
  $('#stats').replaceChildren(
    stat('Paris en cours', s.open),
    stat('Gagnés / perdus', `${s.won} / ${s.lost}`),
    stat('Taux de réussite', `${s.winRate}%`),
    stat('Bénéfice net', `${s.profit >= 0 ? '+' : ''}${fmt(s.profit)}`, s.profit >= 0 ? 'pos' : 'neg'),
  );
  const list = $('#betsList');
  list.replaceChildren();
  if (!wallet.bets.length) {
    list.append(el('p', 'muted', 'Aucun pari pour le moment. Choisis une cote dans la liste des matchs.'));
  }
  for (const bet of wallet.bets.slice(0, 100)) list.append(betCard(bet));
}

function renderResults() {
  const list = $('#resultsList');
  list.replaceChildren();
  const done = game.matches
    .filter((m) => m.status === 'finished')
    .sort((a, b) => b.finishedSeq - a.finishedSeq);
  if (!done.length) list.append(el('p', 'muted', 'Aucun match terminé pour le moment.'));
  for (const m of done) {
    const row = el('div', 'result-row');
    row.append(
      el('span', 'league-tag', m.leagueName),
      el('span', 'rteam home', m.home.name),
      el('span', 'rscore', `${m.score.home} – ${m.score.away}`),
      el('span', 'rteam away', m.away.name),
    );
    list.append(row);
  }
}

function setTab(name) {
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', String(on));
  });
  $('#view-matches').hidden = name !== 'matches';
  $('#view-bets').hidden = name !== 'bets';
  $('#view-results').hidden = name !== 'results';
}

/* ------------------------------------------------------------------ */
/* Divers                                                              */
/* ------------------------------------------------------------------ */

function updateBalance() {
  const node = $('#balance');
  const text = fmt(wallet.balance);
  if (node.textContent !== text) {
    node.textContent = text;
    const wrap = $('.wallet');
    wrap.classList.add('bump');
    setTimeout(() => wrap.classList.remove('bump'), 600);
  }
}

function toast(type, message) {
  const node = el('div', `toast ${type}`, message);
  $('#toasts').append(node);
  setTimeout(() => node.classList.add('out'), 3200);
  setTimeout(() => node.remove(), 3700);
}

function bindStatic() {
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
  document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => setSpeed(Number(b.dataset.speed))));
  $('#modeSingle').addEventListener('click', () => setMode('single'));
  $('#modeCombo').addEventListener('click', () => setMode('combo'));
  $('#comboStake').addEventListener('input', (e) => {
    slip.comboStake = e.target.value;
    updateTotals();
  });
  document.querySelectorAll('.chip-stake').forEach((b) => {
    b.addEventListener('click', () => applyQuickStake(Number(b.dataset.stake)));
  });
  $('#placeBtn').addEventListener('click', placeAll);
  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Réinitialiser le solde (1 000 coins) et tous les paris ?')) return;
    clearGame(localStorage);
    location.reload();
  });
}

/* ------------------------------------------------------------------ */
/* Démarrage                                                           */
/* ------------------------------------------------------------------ */

function boot() {
  const saved = loadGame(localStorage);
  if (saved) {
    game = { matches: saved.matches, seq: saved.seq };
    wallet = saved.wallet;
    // Rattrape le temps écoulé pendant l'absence (plafonné)
    const missed = Math.min(MAX_CATCH_UP, Math.floor((Date.now() - saved.savedAt) / BASE_TICK_MS));
    for (let i = 0; i < missed; i++) applyResult(tick(game), true);
    refundMissing(wallet, game.matches);
  } else {
    game = createGame();
    wallet = createWallet();
    seedMatchday(game, Math.random);
  }

  bindStatic();
  renderLeagueNav();
  syncCards();
  renderSlip();
  renderBets();
  renderResults();
  updateBalance();
  setSpeed(speed);
  persist();
}

boot();
