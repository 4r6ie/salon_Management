import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import * as c from '../controllers/paymentController.js';

const r = Router();

r.use(authenticate, authorize('ADMIN', 'STAFF', 'MANAGER'));

r.get('/', ah(c.list));
r.post('/', ah(c.create));
r.patch('/:id', ah(c.update));

export default r;
