import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import * as c from '../controllers/staffServiceController.js';

const r = Router();

r.get('/capable', authenticate, ah(c.listCapableStaff));

r.use(authenticate, authorize('ADMIN'));

r.get('/:staffId/services', ah(c.listServices));
r.post('/:staffId/services', ah(c.assignServices));
r.delete('/:staffId/services/:serviceId', ah(c.removeService));

export default r;
