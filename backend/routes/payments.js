import { Router } from 'express';
import db from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';

const r = Router();

r.use(authenticate, authorize('ADMIN', 'STAFF'));

r.get(
    '/',
    ah(async (req, res) => {
        const [rows] = await db.query(
            'SELECT p.*,s.sale_number FROM payments p JOIN sales s ON s.id=p.sale_id ORDER BY p.created_at DESC'
        );

        res.json(rows);
    })
);

export default r;