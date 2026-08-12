/** Append-only audit trail for destructive or sensitive operations. */
export class AuditService {
    constructor(database) {
        this.db = database;
    }

    async log(userId, action, entityType, entityId = null, details = null) {
        await this.db.query(
            'INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?,?,?,?,?)',
            [userId || null, action, entityType, entityId == null ? null : String(entityId), details || null]
        );
    }

    async list({ page = 1, limit = 50, action = '' } = {}) {
        const offset = (page - 1) * limit;
        const where = action ? 'WHERE action=?' : '';
        const params = action ? [action] : [];

        const [[{ total }]] = await this.db.query(
            `SELECT COUNT(*) total FROM audit_log ${where}`,
            params
        );

        const [rows] = await this.db.query(
            `SELECT a.*, CONCAT(u.first_name,' ',u.last_name) user_name
             FROM audit_log a
             LEFT JOIN users u ON u.id=a.user_id
             ${where}
             ORDER BY a.created_at DESC, a.id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        return { rows, total, page, limit };
    }
}

import db from '../config/db.js';
export const audit = new AuditService(db);
