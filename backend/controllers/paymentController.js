import { z } from 'zod';
import db from '../config/db.js';
import { audit } from '../services/audit.js';
import { parsePagination, sendRows } from '../utils/pagination.js';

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
    const { enabled, page, limit, offset, search } = parsePagination(
        req.query,
        { limit: 25 }
    );

    const base = 'FROM payments p JOIN sales s ON s.id=p.sale_id';
    let where = '';
    let params = [];

    if (search) {
        where = `WHERE s.sale_number LIKE ? OR p.reference_number LIKE ? OR p.payment_method LIKE ?`;
        params = [`%${search}%`, `%${search}%`, `%${search}%`];
    }

    const [[{ total }]] = await db.query(
        `SELECT COUNT(*) total ${base} ${where}`,
        params
    );

    const [rows] = await db.query(
        `SELECT p.*,s.sale_number ${base} ${where} ORDER BY p.created_at DESC${enabled ? ' LIMIT ? OFFSET ?' : ''}`,
        enabled ? [...params, limit, offset] : params
    );

    sendRows(res, rows, total, page, limit, enabled);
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

    await audit.log(
        req.user.id,
        'PAYMENT_STATUS',
        'payments',
        req.params.id,
        `Status set to ${v.status}`
    );

    res.json({ message: 'Payment updated' });
}
