// Central configuration for ODDSCORE backend.
// All financial values are stored in cents (integer) to avoid float errors.
export const CONFIG = {
  PORT: Number(process.env.PORT || 4000),
  JWT_SECRET: process.env.JWT_SECRET || 'oddscore-dev-secret-please-change',
  JWT_EXPIRES_IN: '7d',

  // Virtual wallet: every new account receives 10 000,00 EUR (fictif).
  INITIAL_BALANCE_CENTS: 1_000_000,

  // Bookmaker margin applied on top of fair probabilities.
  BOOKMAKER_MARGIN: 0.08,
  // Margin kept by the house when a user cashes out.
  CASHOUT_MARGIN: 0.05,

  // Simulation supervisor.
  TICK_INTERVAL_MS: 1000,
  // If true, the simulation keeps running even with zero connected clients
  // (used for testing/demo). Per product spec, default behaviour is to pause
  // the simulated universe when no active session is connected.
  FORCE_SIMULATION: process.env.FORCE_SIMULATION === '1',

  // First admin account created on seed.
  ADMIN_USERNAME: process.env.ADMIN_USERNAME || 'admin',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'admin1234',

  // Default currency (virtual).
  CURRENCY: 'EUR',
};

// Real-time simulation: 1 second of wall-clock == 1 second of match time.
// We NEVER accelerate chronometers artificially.
export const TIME_SCALE = 1;
