// Moteur de simulation en TEMPS RÉEL : 1 minute de match = 1 minute réelle.
// L'état d'un match dépend de l'horloge (kickoffAt) : il rattrape tout seul le temps écoulé,
// même si la page a été fermée entre-temps.

import { LEAGUES } from '../data/leagues.js';
import { MATCH_LENGTH, expectedGoals, computeOdds } from './markets.js';

export const MINUTE_MS = 60_000;
export const ACTIVE_PER_LEAGUE = 3;   // matchs actifs (à venir ou en cours) par championnat
export const KEEP_FINISHED = 12;      // résultats conservés
export const HALF_TIME_AT = 45;       // fin de la 1re mi-temps (minute de jeu)
export const BREAK_MINUTES = 15;      // pause de la mi-temps, en minutes réelles
const PREMATCH_MIN = 2;               // délai avant coup d'envoi d'un match à venir (minutes)
const PREMATCH_MAX = 25;
const EVENTS_KEEP = 200;
const SHOT_RATE = 0.03;
const YELLOW_RATE = 0.008;
const RED_RATE = 0.0006;

export const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

export function createGame() {
  return { matches: [], seq: 0 };
}

/**
 * Minute de jeu affichée après `elapsed` minutes réelles depuis le coup d'envoi.
 * 0-45 : jeu, 45-60 : pause, 61-105 : 2e mi-temps (minutes 46 à 90).
 */
export function gameMinuteAt(elapsed) {
  if (elapsed < HALF_TIME_AT) return Math.max(0, elapsed);
  if (elapsed < HALF_TIME_AT + BREAK_MINUTES) return HALF_TIME_AT;
  return Math.min(MATCH_LENGTH, elapsed - BREAK_MINUTES);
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
  if (match.events.length > EVENTS_KEEP) match.events.shift();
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

export function createMatch(game, league, rng, status, kickoffAt) {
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
    status,            // 'scheduled' | 'live' | 'half' | 'finished'
    kickoffAt,
    minute: 0,
    score: { home: 0, away: 0 },
    events: [],
    odds: {},
    prevOdds: {},
    finishedSeq: null,
    result: null,
  };
  match.odds = computeOdds(match);
  match.prevOdds = { ...match.odds };
  return match;
}

/** Complète chaque championnat jusqu'à ACTIVE_PER_LEAGUE matchs actifs. */
export function refill(game, now, rng, seed = false) {
  for (const league of LEAGUES) {
    const active = game.matches.filter((m) => m.leagueId === league.id && m.status !== 'finished');
    while (active.length < ACTIVE_PER_LEAGUE) {
      const hasLive = active.some((m) => m.status === 'live' || m.status === 'half');
      let match;
      if (seed && !hasLive) {
        // match déjà en cours : le rattrapage du temps se fait dans tick()
        match = createMatch(game, league, rng, 'live', now - randInt(rng, 1, 70) * MINUTE_MS);
      } else if (hasLive) {
        match = createMatch(game, league, rng, 'scheduled', now + randInt(rng, PREMATCH_MIN, PREMATCH_MAX) * MINUTE_MS);
      } else {
        match = createMatch(game, league, rng, 'scheduled', now);
      }
      if (!match) break;
      game.matches.push(match);
      active.push(match);
    }
  }
}

export function seedMatchday(game, now = Date.now(), rng = Math.random) {
  refill(game, now, rng, true);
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

/**
 * Fait avancer tous les matchs jusqu'à l'instant `now` (ms).
 * Appelé régulièrement par l'interface ; rattrape le temps écoulé si besoin.
 */
export function tick(game, now = Date.now(), rng = Math.random) {
  const events = [];
  const finished = [];

  for (const m of game.matches) {
    if (m.status === 'finished') continue;

    if (m.status === 'scheduled') {
      if (now < m.kickoffAt) continue;
      m.status = 'live';
      emit(m, 'kickoff', "Coup d'envoi", events);
    }

    const elapsed = Math.floor((now - m.kickoffAt) / MINUTE_MS);
    const target = gameMinuteAt(elapsed);
    while (m.minute < target) {
      m.minute += 1;
      simulateMinute(m, rng, events);
      if (m.minute === HALF_TIME_AT) emit(m, 'half', 'Mi-temps', events);
      if (m.minute === HALF_TIME_AT + 1) emit(m, 'kickoff2', 'Reprise du jeu', events);
    }

    if (m.minute >= MATCH_LENGTH) {
      m.status = 'finished';
      m.finishedSeq = ++game.seq;
      m.result = { home: m.score.home, away: m.score.away };
      emit(m, 'end', `Fin du match · ${m.score.home}-${m.score.away}`, events);
      finished.push(m);
    } else {
      const inBreak = elapsed >= HALF_TIME_AT && elapsed < HALF_TIME_AT + BREAK_MINUTES;
      m.status = inBreak ? 'half' : 'live';
    }
  }

  for (const m of game.matches) {
    if (m.status !== 'finished') {
      m.prevOdds = m.odds;
      m.odds = computeOdds(m);
    }
  }

  refill(game, now, rng);
  trimFinished(game);
  return { events, finished };
}
