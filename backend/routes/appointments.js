import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import * as c from '../controllers/appointmentController.js';

const r = Router();

r.use(authenticate);

r.get('/', ah(c.list));
r.get('/availability', ah(c.available));

r.post(
    '/',
    authorize('CUSTOMER', 'ADMIN', 'STAFF'),
    ah(c.create)
);

r.patch('/:id/status', ah(c.updateStatus));

export default r;