import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import * as c from '../controllers/purchaseController.js';

const r = Router();

r.use(authenticate, authorize('ADMIN', 'MANAGER', 'STAFF'));

// Suppliers
r.get('/suppliers', ah(c.listSuppliers));
r.post('/suppliers', authorize('ADMIN', 'MANAGER'), ah(c.createSupplier));
r.patch('/suppliers/:id', authorize('ADMIN', 'MANAGER'), ah(c.updateSupplier));
r.delete('/suppliers/:id', authorize('ADMIN', 'MANAGER'), ah(c.deleteSupplier));

// Purchase orders
r.get('/', ah(c.list));
r.post('/', authorize('ADMIN', 'MANAGER'), ah(c.create));
r.get('/:id', ah(c.getOne));
r.post('/:id/receive', authorize('ADMIN', 'MANAGER'), ah(c.receive));
r.post('/:id/cancel', authorize('ADMIN', 'MANAGER'), ah(c.cancel));

export default r;
