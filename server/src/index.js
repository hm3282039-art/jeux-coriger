// ODDSCORE server entry point.
import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { CONFIG } from './config.js';
import db from './db/index.js';
import { mountApi } from './api/index.js';
import { createRealtime } from './realtime/socket.js';
import { createSupervisor } from './match/supervisor.js';
import { backfillPrematchMarkets } from './match/setup.js';
import { seed } from './data/seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
  : null;
app.use(cors(allowedOrigins ? { origin: allowedOrigins } : undefined));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, ts: Date.now() }));

const rt = createRealtime();
const supervisor = createSupervisor(rt);
mountApi(app, supervisor);

// Static frontend (built client/dist) — single-process serving.
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

const server = http.createServer(app);
rt.attach(server);

// Auto-seed on first run.
const sportCount = db.prepare('SELECT COUNT(*) AS c FROM sports').get().c;
if (sportCount === 0) {
  console.log('[seed] base vide — génération des données…');
  seed(true).then((r) => console.log('[seed] terminé:', r)).catch((e) => console.error('[seed] erreur', e));
}

// Pre-match odds: make sure every scheduled match has opening markets/odds.
try {
  const n = backfillPrematchMarkets();
  if (n > 0) console.log(`[prematch] cotes d'ouverture créées pour ${n} match(s) programmé(s).`);
} catch (e) {
  console.error('[prematch] erreur backfill:', e.message);
}

// Force-run when explicitly requested (testing / demo) so the simulation keeps
// running even with no connected browser. Default behaviour: pause when no client.
if (CONFIG.FORCE_SIMULATION) supervisor.setForceRun(true);
else supervisor.init();

supervisor.startLoop();

server.listen(CONFIG.PORT, '0.0.0.0', () => {
  console.log(`ODDSCORE démarré sur http://0.0.0.0:${CONFIG.PORT} (forceRun=${CONFIG.FORCE_SIMULATION})`);
});
