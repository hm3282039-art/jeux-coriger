// Sports engine registry. Adding a sport = implement the engine interface and
// register it here (no other code changes required).
import football from './football.js';
import basketball from './basketball.js';
import nhl from './nhl.js';
import tennis from './tennis.js';

const engines = { football, basketball, nhl, tennis };

export function getEngine(sportKey) {
  return engines[sportKey];
}

export function listSports() {
  return Object.keys(engines);
}
