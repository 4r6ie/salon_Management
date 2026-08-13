/** In-app notifications: no SMTP dependency, works on web + mobile. */
export class NotificationService {
    constructor(database) {
        this.db = database;
    }

    async create(userId, title, body = null) {
        if (!userId) return null;

        const [r] = await this.db.query(
            'INSERT INTO notifications (user_id, title, body) VALUES (?,?,?)',
            [userId, title, body || null]
        );

        const notificationId = r.insertId;

        const [[notification]] = await this.db.query(
            'SELECT * FROM notifications WHERE id=?',
            [notificationId]
        );

        if (global.io && notification) {
            global.emitToUser(global.io, userId, 'notification:new', notification);
        }

        return notificationId;
    }

    async listForUser(userId, { page = 1, limit = 50 } = {}) {
        const offset = (page - 1) * limit;

        const [[{ total }]] = await this.db.query(
            'SELECT COUNT(*) total FROM notifications WHERE user_id=?',
            [userId]
        );

        const [rows] = await this.db.query(
            'SELECT * FROM notifications WHERE user_id=? ORDER BY (read_at IS NULL) DESC, created_at DESC LIMIT ? OFFSET ?',
            [userId, limit, offset]
        );

        return { rows, total, page, limit };
    }

    async unreadCount(userId) {
        const [[{ n }]] = await this.db.query(
            'SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read_at IS NULL',
            [userId]
        );

        return n;
    }

    async markRead(userId, id) {
        const [r] = await this.db.query(
            'UPDATE notifications SET read_at=COALESCE(read_at,NOW()) WHERE id=? AND user_id=?',
            [id, userId]
        );

        return r.affectedRows;
    }

    async markAllRead(userId) {
        await this.db.query(
            'UPDATE notifications SET read_at=COALESCE(read_at,NOW()) WHERE user_id=? AND read_at IS NULL',
            [userId]
        );
    }
}

import db from '../config/db.js';
export const notifications = new NotificationService(db);
