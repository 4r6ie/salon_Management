import { Router } from 'express';
import { z } from 'zod';
import db from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';

const r = Router();

r.use(authenticate, authorize('ADMIN', 'STAFF'));

r.get(
    '/',
    ah(async (req, res) => {
        const [rows] = await db.query(
            'SELECT i.*,p.name product_name FROM inventory_transactions i JOIN products p ON p.id=i.product_id ORDER BY i.created_at DESC'
        );

        res.json(rows);
    })
);

r.post(
    '/adjust',
    ah(async (req, res) => {
        const v = z
            .object({
                productId: z.number().int().positive(),
                quantityChange: z
                    .number()
                    .int()
                    .refine(x => x !== 0),
                type: z.enum([
                    'STOCK_IN',
                    'STOCK_OUT',
                    'ADJUSTMENT',
                    'RETURN'
                ]),
                notes: z.string().max(500).optional()
            })
            .parse(req.body);

        const c = await db.getConnection();

        try {
            await c.beginTransaction();

            const [[p]] = await c.query(
                'SELECT stock_quantity FROM products WHERE id=? FOR UPDATE',
                [v.productId]
            );

            if (!p || p.stock_quantity + v.quantityChange < 0) {
                throw Object.assign(new Error('Invalid product or insufficient stock'), { status: 422, expose: true });
            }

            await c.query(
                'UPDATE products SET stock_quantity=stock_quantity+? WHERE id=?',
                [v.quantityChange, v.productId]
            );

            await c.query(
                'INSERT INTO inventory_transactions (product_id,performed_by_user_id,type,quantity_change,notes) VALUES (?,?,?,?,?)',
                [
                    v.productId,
                    req.user.id,
                    v.type,
                    v.quantityChange,
                    v.notes || null
                ]
            );

            await c.commit();

            res.status(201).json({
                message: 'Stock updated'
            });
        } catch (e) {
            await c.rollback();
            throw e;
        } finally {
            c.release();
        }
    })
);

export default r;

