import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import * as c from '../controllers/salesController.js';

const r = Router();

r.use(authenticate, authorize('ADMIN', 'STAFF'));

r.get('/', ah(c.list));

r.post('/', ah(c.create));

export default r;