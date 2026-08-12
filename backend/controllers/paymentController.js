import { z } from 'zod';
import db from '../config/db.js';

const createSchema = z.object({
    saleId: z.coerce.number().int().positive(),
    paymentMethod: z.enum(['CASH', 'GCASH', 'CARD', 'OTHER']),
    amount: z.coerce.number().positive(),
    referenceNumber: z
        .string()
        .max(100)
        .nullable()
        .optional()
});

const updateSchema = z.object({
    status: z.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED', 'VOIDED']),
    referenceNumber: z
        .string()
        .max(100)
        .nullable()
        .optional()
});

export async function list(req, res) {
    const [rows] = await db.query(
        'SELECT p.*,s.sale_number FROM payments p JOIN sales s ON s.id=p.sale_id ORDER BY p.created_at DESC'
    );

    res.json(rows);
}

export async function create(req, res) {
    const v = createSchema.parse(req.body);

    const [[sale]] = await db.query(
        'SELECT id FROM sales WHERE id=?',
        [v.saleId]
    );

    if (!sale) {
        return res
            .status(404)
            .json({
                message: 'Sale not found'
            });
    }

    const [r] = await db.query(
        "INSERT INTO payments (sale_id,payment_method,amount,status,reference_number) VALUES (?,?,?,'PAID',?)",
        [
            v.saleId,
            v.paymentMethod,
            v.amount,
            v.referenceNumber || null
        ]
    );

    res.status(201).json({ id: r.insertId });
}

export async function update(req, res) {
    const v = updateSchema.parse(req.body);

    const [r] = await db.query(
        "UPDATE payments SET status=?, reference_number=COALESCE(?,reference_number), paid_at=CASE WHEN ?='PAID' AND paid_at IS NULL THEN NOW() ELSE paid_at END WHERE id=?",
        [
            v.status,
            v.referenceNumber ?? null,
            v.status,
            req.params.id
        ]
    );

    if (!r.affectedRows) {
        return res
            .status(404)
            .json({
                message: 'Payment not found'
            });
    }

    res.json({ message: 'Payment updated' });
}
