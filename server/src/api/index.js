// Mounts all API routers. The supervisor instance is injected so admin/matches
// routes can drive the simulation.
import auth from './auth.js';
import matches, { bindSupervisor as bindMatchesSupervisor } from './matches.js';
import bets from './bets.js';
import profile from './profile.js';
import admin, { bindSupervisor as bindAdminSupervisor } from './admin.js';

export function mountApi(app, supervisor) {
  bindMatchesSupervisor(supervisor);
  bindAdminSupervisor(supervisor);
  app.use('/api/auth', auth);
  app.use('/api/matches', matches);
  app.use('/api/bets', bets);
  app.use('/api/profile', profile);
  app.use('/api/admin', admin);
}
