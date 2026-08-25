import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';

export default function createNotificationsRouter(controller) {
    const r = Router();

    r.use(authenticate);

    r.get('/', ah(controller.list));
    r.get('/unread-count', ah(controller.unreadCount));
    r.patch('/read-all', ah(controller.markAllRead));
    r.get('/outbox', authorize('ADMIN', 'MANAGER'), ah(controller.outboxList));
    r.patch('/:id/read', ah(controller.markRead));

    return r;
}
