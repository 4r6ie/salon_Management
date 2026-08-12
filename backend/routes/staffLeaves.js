import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';

export default function createStaffLeavesRouter(controller) {
    const r = Router();

    r.use(authenticate, authorize('ADMIN'));

    r.get('/', ah(controller.list));
    r.post('/', ah(controller.create));
    r.delete('/:id', ah(controller.remove));

    return r;
}
