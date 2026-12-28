// Fictional calendar generation (shared by the seed and the admin panel).
import db from '../db/index.js';

export function generateCalendar({ wipeScheduled = true, perLeague = 8, perKnockout = 8 } = {}) {
  const tx = db.transaction(() => {
    if (wipeScheduled) db.prepare("DELETE FROM matches WHERE status = 'scheduled'").run();
    const comps = db.prepare('SELECT * FROM competitions').all();
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    for (const comp of comps) {
      const teamIds = db.prepare('SELECT id FROM teams WHERE sport_id = ?').all(comp.sport_id).map((t) => t.id);
      if (teamIds.length < 2) continue;
      const count = comp.format === 'knockout' ? Math.min(perKnockout, Math.floor(teamIds.length / 2)) : perLeague;
      const used = new Set();
      let made = 0, attempts = 0;
      while (made < count && attempts < count * 12) {
        attempts++;
        const i = rnd(0, teamIds.length - 1);
        let j = rnd(0, teamIds.length - 1);
        if (i === j) continue;
        const key = [Math.min(i, j), Math.max(i, j)].join('-');
        if (used.has(key)) continue;
        used.add(key);
        const home = teamIds[i], away = teamIds[j];
        const dayOffset = made % 7;
        const hour = rnd(12, 21), minute = rnd(0, 59);
        const sched = new Date(Date.now() + dayOffset * 86400000 + hour * 3600000 + minute * 60000);
        db.prepare(`INSERT INTO matches (sport_id, competition_id, home_team_id, away_team_id, status, scheduled_at, period_length)
                    VALUES (?, ?, ?, ?, 'scheduled', ?, 0)`)
          .run(comp.sport_id, comp.id, home, away, sched.toISOString());
        made++;
      }
    }
  });
  tx();
  return db.prepare("SELECT COUNT(*) AS c FROM matches WHERE status = 'scheduled'").get().c;
}
