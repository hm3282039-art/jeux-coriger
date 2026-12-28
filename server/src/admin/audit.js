// Audit log for sensitive administrative actions.
import db from '../db/index.js';

export function logAudit(adminId, action, entity = null, entityId = null, details = null) {
  db.prepare(`INSERT INTO audit_log (admin_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?)`)
    .run(adminId ?? null, action, entity, entityId ?? null, details ? JSON.stringify(details) : null);
}

export function getAuditLog(limit = 100) {
  return db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT ?').all(limit);
}
