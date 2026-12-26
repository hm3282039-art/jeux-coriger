// Interface BetLive : rendu DOM, ticket de pari, onglets, fiche de match et horloge temps réel.

import { LEAGUES } from './data/leagues.js';
import { createGame, seedMatchday, tick, MINUTE_MS } from './core/engine.js';
import { SELECTIONS, MARKET_ROWS, round2 } from './core/markets.js';
import {
  createWallet, placeBet, settleFinishedMatch, refundMissing, summarize,
  BetError, MAX_LEGS, MAX_COMBO_ODDS, MAX_STAKE,
} from './core/betting.js';
import { crestSvg } from './core/crest.js';

// Logo local (dossier logos/, ignoré par Git) si présent, sinon écusson généré.
function crestEl(team, size) {
  const wrap = el('span', 'crest');
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  const img = new Image(size, size);
  img.alt = '';
  img.className = 'crest-img';
  img.decoding = 'async';
  img.onerror = () => { wrap.innerHTML = crestSvg(team, size); };
  img.src = `logos/${team.id}.png?v=2`; // version : évite les anciens logos gardés en cache
  wrap.append(img);
  return wrap;
}
import { saveGame, loadGame, clearGame } from './core/store.js';

const TICK_MS = 1000;
const MAX_SLIP_LEGS = 12;
const FEED_MAX = 60;
const SAVE_EVERY = 5;

const $ = (sel, root = document) => root.querySelector(sel);
const fmt = (n) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const eur = (n) => `${fmt(n)} €`; // euros fictifs : affichage uniquement, aucune valeur réelle
const clock = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const keyOf = (matchId, selection) => `${matchId}|${selection}`;
const idNum = (m) => parseInt(m.id.slice(1), 10);
const isLive = (m) => m.status === 'live' || m.status === 'half';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

let game;
let wallet;
let tickCount = 0;
let filter = 'ALL';
let detailMatchId = null;
const slip = { mode: 'single', legs: [], stakes: {}, comboStake: '' };
const cards = new Map();

/* ------------------------------------------------------------------ */
/* Persistance                                                         */
/* ------------------------------------------------------------------ */

function persist() {
  try {
    saveGame(localStorage, { matches: game.matches, seq: game.seq, wallet });
  } catch {
    // stockage indisponible : le jeu continue sans sauvegarde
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
/* Horloge temps réel                                                  */
/* ------------------------------------------------------------------ */

function loop() {
  const now = Date.now();
  applyResult(tick(game, now), false);
  syncCards(now);
  updateSlipOdds();
  if (detailMatchId) renderDetail();
  tickCount += 1;
  if (tickCount % SAVE_EVERY === 0) persist();
  setTimeout(loop, TICK_MS);
}

function applyResult(res, silent) {
  if (!silent) for (const ev of res.events) addFeed(ev);

  if (res.finished.length) {
    for (const m of res.finished) {
      for (const bet of settleFinishedMatch(wallet, m)) {
        if (silent) continue;
        if (bet.status === 'won') toast('success', `Pari gagnant ! +${eur(bet.payout)}`);
        else toast('error', `Pari perdu (${eur(bet.stake)})`);
      }
    }
    renderBets();
    renderResults();
    updateBalance();
    persist();
  }

  const active = new Set(game.matches.filter((m) => m.status !== 'finished').map((m) => m.id));
  const before = slip.legs.length;
  slip.legs = slip.legs.filter((l) => active.has(l.matchId));
  if (slip.legs.length !== before) {
    renderSlip();
    syncSelectedMarks();
  }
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

/** Pré-remplit le fil avec les derniers événements des matchs en cours. */
function seedFeed() {
  const events = game.matches
    .filter(isLive)
    .flatMap((m) => m.events.filter((e) => e.type !== 'shot'))
    .sort((a, b) => a.minute - b.minute)
    .slice(-15);
  for (const ev of events) addFeed(ev); // addFeed insère en haut : le plus récent reste en tête
}

/* ------------------------------------------------------------------ */
/* Championnats et cartes de match                                     */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Menu des championnats                                               */
/* ------------------------------------------------------------------ */

const navRefs = new Map(); // id -> { btn, count, live }

function navItem(id, label) {
  const btn = el('button', 'nav-item');
  btn.type = 'button';
  btn.dataset.league = id;
  const live = el('span', 'ld');
  const name = el('span', 'nm', label);
  const count = el('span', 'n', '0');
  btn.append(live, name, count);
  btn.addEventListener('click', () => setFilter(id));
  navRefs.set(id, { btn, count, live });
  return btn;
}

function renderLeagueNav() {
  const nav = $('#leagues');
  nav.replaceChildren(navItem('ALL', 'Tous les matchs'));
  for (const league of LEAGUES) nav.append(navItem(league.id, league.name));
}

function setFilter(id) {
  filter = id;
  for (const r of cards.values()) r.el.remove();
  cards.clear();
  for (const id2 of [...groupElems.keys()]) removeGroup(id2);
  syncCards(Date.now());
}

function updateNavCounts() {
  const active = game.matches.filter((m) => m.status !== 'finished');
  const update = (id, list) => {
    const ref = navRefs.get(id);
    if (!ref) return;
    ref.count.textContent = String(list.length);
    ref.live.textContent = list.some(isLive) ? '•' : '';
    ref.btn.classList.toggle('active', filter === id);
  };
  update('ALL', active);
  for (const league of LEAGUES) update(league.id, active.filter((m) => m.leagueId === league.id));
}

/* ------------------------------------------------------------------ */
/* Lignes de matchs                                                    */
/* ------------------------------------------------------------------ */

function flash(node, dir) {
  node.classList.remove('up', 'down');
  void node.offsetWidth;
  node.classList.add(dir);
}

function bumpScore(node, value) {
  node.textContent = String(value);
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
  setTimeout(() => node.classList.remove('bump'), 1000);
}

function statusFor(m, now) {
  if (m.status === 'live') return { text: `${m.minute}'`, cls: 'status live', sub: '' };
  if (m.status === 'half') return { text: 'MI-TEMPS', cls: 'status half', sub: '' };
  const mins = Math.max(1, Math.ceil((m.kickoffAt - now) / MINUTE_MS));
  return { text: clock.format(new Date(m.kickoffAt)), cls: 'status upcoming', sub: `dans ${mins} min` };
}

function createCard(m) {
  const root = el('div', 'row');
  root.dataset.id = m.id;

  const time = el('div', 'row-time');
  const status = el('span', 'status');
  time.append(status, el('span', 'row-league', m.leagueName));

  const teams = el('div', 'row-teams');
  const line = (team, cls) => {
    const wrap = el('div', `rteam-line ${cls}`);
    const crest = crestEl(team, 26);
    const score = el('span', 'rscore', '');
    wrap.append(crest, el('span', 'tname', team.name), score);
    teams.append(wrap);
    return score;
  };
  const sh = line(m.home, 'home');
  const sa = line(m.away, 'away');

  const odds = {};
  const buttons = [];
  for (const key of ['1', 'X', '2']) {
    const b = el('button', 'odd');
    b.type = 'button';
    b.dataset.key = key;
    b.title = `${SELECTIONS[key].label}`;
    const ov = el('span', 'ov', '–');
    b.append(el('span', 'ol', SELECTIONS[key].short), ov);
    b.addEventListener('click', () => toggleSelection(m.id, key));
    odds[key] = { btn: b, ov, shown: undefined };
    buttons.push(b);
  }

  const more = el('button', 'row-more', '+ marchés');
  more.type = 'button';
  more.addEventListener('click', () => openDetail(m.id));

  root.append(time, teams, ...buttons, more);
  return { el: root, status, sh, sa, odds };
}

function updateCard(r, m, now) {
  const st = statusFor(m, now);
  r.status.textContent = st.text;
  r.status.className = st.cls;

  const showScore = m.status !== 'scheduled';
  for (const [node, value] of [[r.sh, m.score.home], [r.sa, m.score.away]]) {
    if (!showScore) {
      if (node.textContent !== '') node.textContent = '';
    } else if (node.textContent !== String(value)) {
      bumpScore(node, value);
    }
  }

  for (const key of Object.keys(r.odds)) {
    const o = r.odds[key];
    const v = m.odds[key];
    if (v === undefined) continue;
    if (o.shown !== undefined && v !== o.shown) flash(o.btn, v > o.shown ? 'up' : 'down');
    o.shown = v;
    o.ov.textContent = v.toFixed(2);
    const picked = slip.legs.some((l) => l.matchId === m.id && l.selection === key);
    o.btn.classList.toggle('selected', picked);
    o.btn.setAttribute('aria-pressed', String(picked));
  }
}

const groupElems = new Map(); // leagueId -> { root, list }

function ensureGroup(league) {
  let g = groupElems.get(league.id);
  if (!g) {
    const root = el('div', 'group');
    const head = el('div', 'group-head');
    head.append(el('span', '', league.name), el('span', 'country', league.country));
    const list = el('div', 'rows');
    root.append(head, list);
    g = { root, list };
    groupElems.set(league.id, g);
    const idx = LEAGUES.findIndex((l) => l.id === league.id);
    const after = LEAGUES.slice(idx + 1).map((l) => groupElems.get(l.id)).find(Boolean);
    $('#upcomingList').insertBefore(root, after ? after.root : null);
  }
  return g;
}

function removeGroup(id) {
  const g = groupElems.get(id);
  if (g) {
    g.root.remove();
    groupElems.delete(id);
  }
}

function placeInList(list, container, now) {
  list.forEach((m, i) => {
    let r = cards.get(m.id);
    if (!r) {
      r = createCard(m);
      cards.set(m.id, r);
    }
    updateCard(r, m, now);
    if (container.children[i] !== r.el) container.insertBefore(r.el, container.children[i] || null);
  });
}

function syncCards(now) {
  const visible = game.matches.filter((m) => m.status !== 'finished' && (filter === 'ALL' || m.leagueId === filter));
  const live = visible.filter(isLive).sort((a, b) => idNum(a) - idNum(b));
  // Accueil : les 6 matchs en direct les plus avancés, sans les matchs à venir.
  // Paris sportifs : tous les matchs (en direct et à venir).
  const home = document.body.dataset.view === 'home';
  const liveShown = home ? live.slice(0, 6) : live;
  const upcoming = home ? [] : visible.filter((m) => !isLive(m));

  const wanted = new Set([...liveShown, ...upcoming].map((m) => m.id));
  for (const [id, r] of cards) {
    if (!wanted.has(id)) {
      r.el.remove();
      cards.delete(id);
    }
  }

  placeInList(liveShown, $('#liveList'), now);

  const withUpcoming = new Set();
  for (const league of LEAGUES) {
    const list = upcoming
      .filter((m) => m.leagueId === league.id)
      .sort((a, b) => a.kickoffAt - b.kickoffAt || idNum(a) - idNum(b));
    if (!list.length) {
      removeGroup(league.id);
      continue;
    }
    withUpcoming.add(league.id);
    placeInList(list, ensureGroup(league).list, now);
  }
  for (const id of [...groupElems.keys()]) if (!withUpcoming.has(id)) removeGroup(id);

  $('#secLive').hidden = liveShown.length === 0;
  $('#secUpcoming').hidden = upcoming.length === 0;
  $('#liveCount').textContent = String(live.length);
  $('#heroLive').textContent = String(live.length);
  $('#emptyMatches').hidden = visible.length > 0;
  updateNavCounts();
}

function syncSelectedMarks() {
  for (const [id, r] of cards) {
    for (const key of Object.keys(r.odds)) {
      const picked = slip.legs.some((l) => l.matchId === id && l.selection === key);
      r.odds[key].btn.classList.toggle('selected', picked);
      r.odds[key].btn.setAttribute('aria-pressed', String(picked));
    }
  }
}

/* ------------------------------------------------------------------ */
/* Fiche de match                                                      */
/* ------------------------------------------------------------------ */

function openDetail(matchId) {
  detailMatchId = matchId;
  renderDetail();
  $('#detail').showModal();
}

function renderDetail() {
  const m = findMatch(detailMatchId);
  const dialog = $('#detail');
  if (!m) {
    detailMatchId = null;
    if (dialog.open) dialog.close();
    return;
  }
  const body = $('#detailBody');
  body.replaceChildren();

  const st = statusFor(m, Date.now());
  body.append(el('div', 'd-league', m.leagueName));

  const head = el('div', 'd-head');
  const h = el('div', 'd-team');
  const hc = crestEl(m.home, 64);
  h.append(hc, el('span', 'd-name', m.home.name));
  const a = el('div', 'd-team');
  const ac = crestEl(m.away, 64);
  a.append(el('span', 'd-name', m.away.name), ac);
  const sc = el('div', 'd-score');
  sc.append(el('span', '', String(m.score.home)), el('span', 'sep', '–'), el('span', '', String(m.score.away)));
  head.append(h, sc, a);
  const statusLine = el('div', 'd-status');
  statusLine.append(el('span', st.cls, st.text));
  if (st.sub) statusLine.append(el('span', 'muted', st.sub));
  body.append(head, statusLine);

  if (m.status !== 'finished') {
    const odds = el('div', 'd-odds');
    for (const row of MARKET_ROWS) {
      const line = el('div', 'd-row');
      line.append(el('span', 'ml', row.name));
      const btns = el('div', 'btns');
      for (const key of row.keys) {
        const b = el('button', 'odd' + (slip.legs.some((l) => l.matchId === m.id && l.selection === key) ? ' selected' : ''));
        b.type = 'button';
        b.append(el('span', 'ol', SELECTIONS[key].short), el('span', 'ov', m.odds[key].toFixed(2)));
        b.addEventListener('click', () => toggleSelection(m.id, key));
        btns.append(b);
      }
      line.append(btns);
      odds.append(line);
    }
    body.append(odds);
  }

  body.append(el('h3', 'd-sub', 'Chronologie'));
  const list = el('ol', 'd-timeline');
  const events = m.events.filter((e) => e.type !== 'shot').slice().reverse();
  if (!events.length) list.append(el('li', 'muted', 'Pas encore d’événement.'));
  for (const ev of events) {
    const li = el('li', `ev ev-${ev.type}`);
    li.append(el('span', 'ev-min', `${ev.minute}'`), el('span', 'ev-text', ev.text));
    list.append(li);
  }
  body.append(list);

  if (!dialog.open) dialog.showModal();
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
  if (detailMatchId) renderDetail();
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
    slip.legs = slip.legs
      .reverse()
      .filter((l) => {
        if (seen.has(l.matchId)) return false;
        seen.add(l.matchId);
        return true;
      })
      .reverse();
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
  const fab = document.getElementById('fabCount');
  if (fab) fab.textContent = String(slip.legs.length);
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
    hint = `Mise maximale : ${eur(MAX_STAKE)}.`;
    blocked = true;
  }

  $('#totalStake').textContent = eur(stake);
  $('#totalOdds').textContent = oddsText;
  $('#totalPotential').textContent = eur(potential);
  $('#slipHint').textContent = hint;

  const btn = $('#placeBtn');
  btn.disabled = !slip.legs.length || stake <= 0 || blocked;
  btn.textContent = stake > 0 ? `Parier ${eur(stake)}` : 'Parier';
}

function placeAll() {
  const now = Date.now();
  try {
    if (slip.mode === 'combo') {
      const bet = placeBet(wallet, game.matches, slip.legs, slip.comboStake, now);
      toast('success', `Combiné placé · cote ${bet.odds.toFixed(2)} · gain possible ${eur(bet.potential)}`);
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
  const tail = bet.status === 'won' ? `Gain : ${eur(bet.payout)}`
    : bet.status === 'open' ? `Gain possible : ${eur(bet.potential)}`
      : bet.status === 'void' ? 'Mise remboursée'
        : 'Mise perdue';
  foot.append(el('span', '', `Mise ${eur(bet.stake)} · Cote ${bet.odds.toFixed(2)}`), el('span', '', tail));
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
    stat('Bénéfice net', `${s.profit >= 0 ? '+' : ''}${eur(s.profit)}`, s.profit >= 0 ? 'pos' : 'neg'),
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
  document.body.dataset.view = name;
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', String(on));
  });
  $('#view-matches').hidden = name !== 'matches' && name !== 'home';
  $('#view-bets').hidden = name !== 'bets';
  syncCards(Date.now());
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
  $('#heroAll').addEventListener('click', () => setTab('matches'));
  const setTicket = (open) => {
    document.body.classList.toggle('ticket-open', open);
    $('#ticketFab').setAttribute('aria-expanded', String(open));
  };
  $('#ticketFab').addEventListener('click', () => setTicket(!document.body.classList.contains('ticket-open')));
  $('#ticketClose').addEventListener('click', () => setTicket(false));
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
  $('#detailClose').addEventListener('click', () => $('#detail').close());
  $('#detail').addEventListener('close', () => { detailMatchId = null; });
  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Réinitialiser le solde (1 000 €) et tous les paris ?')) return;
    clearGame(localStorage);
    location.reload();
  });
}

/* ------------------------------------------------------------------ */
/* Démarrage                                                           */
/* ------------------------------------------------------------------ */

function startFresh(now) {
  game = createGame();
  wallet = createWallet();
  seedMatchday(game, now, Math.random);
  applyResult(tick(game, now), true);
}

function restoreOrStart(now) {
  const saved = loadGame(localStorage);
  if (saved) {
    game = { matches: saved.matches, seq: saved.seq };
    wallet = saved.wallet;
    // Rattrape silencieusement le temps écoulé pendant l'absence (paris réglés au passage)
    applyResult(tick(game, now), true);
    refundMissing(wallet, game.matches, now);
  } else {
    startFresh(now);
  }
}

function boot() {
  const now = Date.now();
  try {
    restoreOrStart(now);
    // Vérifie que la sauvegarde est exploitable (sinon erreur de rendu plus loin)
    for (const m of game.matches) {
      if (!m || !m.home || !m.away || !m.leagueId || !m.odds) throw new Error('match incompatible');
    }
  } catch (err) {
    // Sauvegarde d'une version précédente ou corrompue : on repart d'une partie neuve
    console.warn('Sauvegarde incompatible, nouvelle partie.', err);
    clearGame(localStorage);
    startFresh(now);
  }

  seedFeed();
  bindStatic();
  renderLeagueNav();
  syncCards(now);
  renderSlip();
  renderBets();
  renderResults();
  updateBalance();
  persist();
  setTimeout(loop, TICK_MS);
}

boot();
