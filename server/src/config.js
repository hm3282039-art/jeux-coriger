// Central configuration for ODDSCORE backend.
// All financial values are stored in cents (integer) to avoid float errors.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SECRET_FILE = path.resolve(__dirname, '../data/.jwt_secret');

function loadJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  try {
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    return generated;
  } catch {
    // Ephemeral fallback if filesystem is read-only (never a hardcoded string).
    return crypto.randomBytes(48).toString('hex');
  }
}

export const CONFIG = {
  PORT: Number(process.env.PORT || 4000),
  JWT_SECRET: loadJwtSecret(),
  JWT_EXPIRES_IN: '7d',

  // Virtual wallet: every new account receives 10 000,00 EUR (fictif).
  INITIAL_BALANCE_CENTS: 1_000_000,

  // Bookmaker margin applied on top of fair probabilities.
  BOOKMAKER_MARGIN: 0.08,
  // Margin kept by the house when a user cashes out.
  CASHOUT_MARGIN: 0.05,

  // Simulation supervisor.
  TICK_INTERVAL_MS: 1000,
  // If true, the simulation keeps running even with zero connected clients.
  FORCE_SIMULATION: process.env.FORCE_SIMULATION === '1',

  // First admin account created on seed (override via env in production).
  ADMIN_USERNAME: process.env.ADMIN_USERNAME || 'admin',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'admin1234',

  // Default currency (virtual).
  CURRENCY: 'EUR',
};

// Real-time simulation: 1 second of wall-clock == 1 second of match time.
export const TIME_SCALE = 1;
