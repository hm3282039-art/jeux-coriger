// Moteur de simulation : matchs en direct, événements et cycle des journées.
// Une itération de tick() = 1 minute de jeu. L'appelant règle la vitesse.

import { LEAGUES } from '../data/leagues.js';
import { MATCH_LENGTH, expectedGoals, computeOdds } from './markets.js';

export const ACTIVE_PER_LEAGUE = 3;   // matchs actifs (en cours ou à venir) par championnat
export const KEEP_FINISHED = 12;      // résultats conservés
const KICKOFF_MIN = 25;               // délai avant coup d'envoi (en ticks)
const KICKOFF_MAX = 150;
const HALF_TIME = 45;
const SHOT_RATE = 0.03;
const YELLOW_RATE = 0.008;
const RED_RATE = 0.0006;

export const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

export function createGame() {
  return { matches: [], seq: 0 };
}

function emit(match, type, text, out) {
  const ev = {
    matchId: match.id,
    label: `${match.home.short} – ${match.away.short}`,
    minute: match.minute,
    type,
    text,
  };
  match.events.push(ev);
  if (match.events.length > 20) match.events.shift();
  if (out) out.push(ev);
  return ev;
}

function simulateMinute(match, rng, out) {
  for (const side of ['home', 'away']) {
    const team = match[side];
    if (rng() < match.lam[side] / MATCH_LENGTH) {
      match.score[side] += 1;
      const scorer = pick(team.players, rng);
      emit(match, 'goal', `But de ${scorer} (${team.short}) · ${match.score.home}-${match.score.away}`, out);
    }
    if (rng() < SHOT_RATE) emit(match, 'shot', `Tir cadré de ${pick(team.players, rng)} (${team.short})`, null);
    if (rng() < YELLOW_RATE) emit(match, 'yellow', `Carton jaune pour ${pick(team.players, rng)} (${team.short})`, out);
    if (rng() < RED_RATE) emit(match, 'red', `Carton rouge pour ${pick(team.players, rng)} (${team.short})`, out);
  }
}

function teamView(club) {
  return { id: club.id, name: club.name, short: club.short, colors: club.colors, players: club.players, rating: club.rating };
}

/**
 * Crée un match pour un championnat.
 * status 'live' + warm=true : le match démarre déjà avancé (score réaliste).
 */
export function createMatch(game, league, rng, status, warm = false) {
  const busy = new Set();
  for (const m of game.matches) {
    if (m.status !== 'finished') {
      busy.add(m.home.id);
      busy.add(m.away.id);
    }
  }
  const pool = league.clubs.filter((c) => !busy.has(c.id));
  if (pool.length < 2) return null;

  const home = pick(pool, rng);
  const away = pick(pool.filter((c) => c.id !== home.id), rng);
  game.seq += 1;

  const match = {
    id: `m${game.seq}`,
    leagueId: league.id,
    leagueName: league.name,
    home: teamView(home),
    away: teamView(away),
    lam: expectedGoals(home.rating, away.rating),
    status,
    minute: 0,
    countdown: 0,
    score: { home: 0, away: 0 },
    events: [],
    odds: {},
    prevOdds: {},
    finishedSeq: null,
    result: null,
  };

  if (status === 'scheduled') {
    match.countdown = randInt(rng, KICKOFF_MIN, KICKOFF_MAX);
  } else if (warm) {
    const minutes = randInt(rng, 1, 70);
    for (let i = 1; i <= minutes; i++) {
      match.minute = i;
      simulateMinute(match, rng, null);
    }
  }

  match.odds = computeOdds(match);
  match.prevOdds = { ...match.odds };
  return match;
}

/** Complète chaque championnat jusqu'à ACTIVE_PER_LEAGUE matchs actifs. */
export function refill(game, rng, warm = false) {
  for (const league of LEAGUES) {
    const active = game.matches.filter((m) => m.leagueId === league.id && m.status !== 'finished');
    while (active.length < ACTIVE_PER_LEAGUE) {
      const hasLive = active.some((m) => m.status === 'live');
      const m = createMatch(game, league, rng, hasLive ? 'scheduled' : 'live', warm);
      if (!m) break;
      game.matches.push(m);
      active.push(m);
    }
  }
}

export function seedMatchday(game, rng = Math.random) {
  refill(game, rng, true);
}

function trimFinished(game) {
  const finished = game.matches
    .filter((m) => m.status === 'finished')
    .sort((a, b) => a.finishedSeq - b.finishedSeq);
  const drop = new Set(finished.slice(0, Math.max(0, finished.length - KEEP_FINISHED)).map((m) => m.id));
  for (let i = game.matches.length - 1; i >= 0; i--) {
    if (drop.has(game.matches[i].id)) game.matches.splice(i, 1);
  }
}

/** Avance le jeu d'une minute. Retourne les événements et les matchs terminés. */
export function tick(game, rng = Math.random) {
  const events = [];
  const finished = [];

  for (const m of game.matches) {
    if (m.status === 'scheduled') {
      m.countdown -= 1;
      if (m.countdown <= 0) {
        m.status = 'live';
        m.minute = 0;
        emit(m, 'kickoff', "Coup d'envoi", events);
      }
    } else if (m.status === 'live') {
      m.minute += 1;
      simulateMinute(m, rng, events);
      if (m.minute === HALF_TIME) emit(m, 'half', 'Mi-temps', events);
      if (m.minute >= MATCH_LENGTH) {
        m.status = 'finished';
        m.finishedSeq = ++game.seq;
        m.result = { home: m.score.home, away: m.score.away };
        emit(m, 'end', `Fin du match · ${m.score.home}-${m.score.away}`, events);
        finished.push(m);
      }
    }
  }

  for (const m of game.matches) {
    if (m.status !== 'finished') {
      m.prevOdds = m.odds;
      m.odds = computeOdds(m);
    }
  }

  refill(game, rng);
  trimFinished(game);
  return { events, finished };
}
