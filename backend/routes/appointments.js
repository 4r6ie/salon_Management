import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import * as c from '../controllers/appointmentController.js';

const r = Router();

r.use(authenticate);

r.get('/', ah(c.list));
r.get('/availability', ah(c.available));
r.get('/:id', ah(c.getOne));

r.post(
    '/',
    authorize('CUSTOMER', 'ADMIN', 'STAFF', 'MANAGER'),
    ah(c.create)
);

r.patch('/:id/status', ah(c.updateStatus));
r.patch('/:id/reschedule', ah(c.reschedule));

export default r;