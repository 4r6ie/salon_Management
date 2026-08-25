/** In-app notifications with optional email/SMS fan-out via the outbox. */
export class NotificationService {
    constructor(database, outbox = null) {
        this.db = database;
        this.outbox = outbox;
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

        // Fan out to email/SMS when providers are configured. Fire-and-forget:
        // delivery problems must never block the API response.
        if (this.outbox && body) {
            this.deliverExternally(userId, title, body).catch(e =>
                console.error('Notification fan-out failed:', e.message)
            );
        }

        return notificationId;
    }

    async deliverExternally(userId, title, body) {
        const [[user]] = await this.db.query(
            'SELECT email, phone FROM users WHERE id=?',
            [userId]
        );

        if (!user) return;

        const text = `${title}\n\n${body}`;

        if (user.email) {
            await this.outbox.dispatch({
                channel: 'EMAIL',
                recipient: user.email,
                subject: title,
                body: text,
                referenceType: 'NOTIFICATION',
                referenceId: notificationId
            });
        }

        if (user.phone) {
            await this.outbox.dispatch({
                channel: 'SMS',
                recipient: user.phone,
                body: text,
                referenceType: 'NOTIFICATION',
                referenceId: notificationId
            });
        }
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
