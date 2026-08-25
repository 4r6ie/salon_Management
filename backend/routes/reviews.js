import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import * as c from '../controllers/reviewController.js';

const r = Router();

r.use(authenticate);

// Customers rate their completed appointments and read their own reviews.
r.post('/', authorize('CUSTOMER'), ah(c.create));
r.get('/mine', authorize('CUSTOMER'), ah(c.mine));

// Staff ratings overview for management and the staff page.
r.get('/summary', authorize('ADMIN', 'MANAGER', 'STAFF'), ah(c.summary));
r.get('/staff/:staffId', authorize('ADMIN', 'MANAGER', 'STAFF'), ah(c.forStaff));

export default r;
