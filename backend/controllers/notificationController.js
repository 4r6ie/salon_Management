import { parsePagination } from '../utils/pagination.js';

export class NotificationController {
    constructor(notificationService, outbox = null) {
        this.notifications = notificationService;
        this.outbox = outbox;
    }

    /** Delivery log for email/SMS — admins verify provider health here. */
    outboxList = async (req, res) => {
        if (!this.outbox) {
            return res.json([]);
        }

        res.json(await this.outbox.recent(100));
    };

    list = async (req, res) => {
        const { page, limit } = parsePagination(req.query, { limit: 50 });
        const result = await this.notifications.listForUser(req.user.id, {
            page,
            limit
        });

        res.json(result);
    };

    unreadCount = async (req, res) =>
        res.json({
            count: await this.notifications.unreadCount(req.user.id)
        });

    markRead = async (req, res) => {
        const updated = await this.notifications.markRead(
            req.user.id,
            req.params.id
        );

        if (!updated) {
            return res
                .status(404)
                .json({ message: 'Notification not found' });
        }

        res.json({ message: 'Marked as read' });
    };

    markAllRead = async (req, res) => {
        await this.notifications.markAllRead(req.user.id);
        res.json({ message: 'All notifications read' });
    };
}
