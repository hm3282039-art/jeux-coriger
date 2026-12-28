// Sports data provider registry (MISSION 4).
// Transparently reports which data sources are configured vs not connected.
// Never pretends an external API is connected without a real tested request.
import db from '../../db/index.js';

export function getDataProvidersStatus() {
  const counts = {
    sports: db.prepare('SELECT COUNT(*) AS c FROM sports').get().c,
    competitions: db.prepare('SELECT COUNT(*) AS c FROM competitions').get().c,
    teams: db.prepare('SELECT COUNT(*) AS c FROM teams').get().c,
    players: db.prepare('SELECT COUNT(*) AS c FROM players').get().c,
    matches: db.prepare('SELECT COUNT(*) AS c FROM matches').get().c,
  };
  const seededAt = db.prepare("SELECT value FROM settings WHERE key = 'app.seeded_at'").get()?.value || null;

  return {
    activeSource: 'static_seed',
    lastSyncedAt: seededAt,
    counts,
    calendarMode: 'fictional_oddscore',
    providers: [
      {
        id: 'static_seed',
        name: 'Base locale statique (seed ODDSCORE)',
        status: 'connected',
        note: 'Données réelles d’équipes/joueurs en base locale SQLite. Calendrier fictif.',
      },
      {
        id: 'api_football',
        name: 'API-Football (connecteur prêt)',
        status: process.env.API_FOOTBALL_KEY ? 'configured_untested' : 'not_configured',
        note: 'Aucune requête externe effectuée (variable API_FOOTBALL_KEY absente ou sandbox hors-ligne).',
      },
      {
        id: 'the_odds_api',
        name: 'The Odds API (connecteur prêt)',
        status: process.env.ODDS_API_KEY ? 'configured_untested' : 'not_configured',
        note: 'Cotes générées dynamiquement par le moteur Poisson interne ODDSCORE.',
      },
    ],
  };
}
