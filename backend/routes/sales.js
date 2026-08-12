import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import * as c from '../controllers/salesController.js';

const r = Router();

r.use(authenticate, authorize('ADMIN', 'STAFF', 'MANAGER'));

r.get('/', ah(c.list));

r.post('/', ah(c.create));

r.get('/:id', ah(c.getOne));
r.post('/:id/void', ah(c.voidSale));
r.post('/:id/refund', ah(c.refundSale));

export default r;