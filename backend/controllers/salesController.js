import { z } from 'zod';
import db from '../config/db.js';
import { resolveCustomerId } from '../services/users.js';
import { audit } from '../services/audit.js';
import { parsePagination, sendRows } from '../utils/pagination.js';

const schema = z.object({
    customerId: z
        .number()
        .int()
        .positive()
        .nullable()
        .optional(),

    appointmentId: z
        .number()
        .int()
        .positive()
        .nullable()
        .optional(),

    staffId: z
        .number()
        .int()
        .positive()
        .nullable()
        .optional(),

    discountAmount: z.coerce
        .number()
        .min(0)
        .default(0),

    paymentMethod: z.enum([
        'CASH',
        'GCASH',
        'CARD',
        'OTHER'
    ]),

    items: z
        .array(
            z.object({
                itemType: z.enum([
                    'SERVICE',
                    'PRODUCT'
                ]),

                id: z
                    .number()
                    .int()
                    .positive(),

                quantity: z.coerce
                    .number()
                    .positive()
                    .default(1),

                discountAmount: z.coerce
                    .number()
                    .min(0)
                    .default(0)
            })
        )
        .min(1)
});

export async function list(req, res) {
    const { enabled, page, limit, offset, search } = parsePagination(
        req.query,
        { limit: 25 }
    );

    const base = `FROM sales s
         JOIN users u ON u.id=s.created_by_user_id
         LEFT JOIN customers c ON c.id=s.customer_id
         LEFT JOIN users cu ON cu.id=c.user_id`;

    let where = '';
    let params = [];

    if (search) {
        where = `WHERE s.sale_number LIKE ? OR CONCAT(u.first_name,' ',u.last_name) LIKE ? OR CONCAT(cu.first_name,' ',cu.last_name) LIKE ?`;
        params = [`%${search}%`, `%${search}%`, `%${search}%`];
    }

    const [[{ total }]] = await db.query(
        `SELECT COUNT(*) total ${base} ${where}`,
        params
    );

    const [rows] = await db.query(
        `SELECT s.*, CONCAT(u.first_name,' ',u.last_name) created_by, CONCAT(cu.first_name,' ',cu.last_name) customer_name ${base} ${where} ORDER BY s.created_at DESC${enabled ? ' LIMIT ? OFFSET ?' : ''}`,
        enabled ? [...params, limit, offset] : params
    );

    sendRows(res, rows, total, page, limit, enabled);
}

export async function getOne(req, res) {
    const [[sale]] = await db.query(
        `SELECT s.*, CONCAT(u.first_name,' ',u.last_name) created_by, CONCAT(cu.first_name,' ',cu.last_name) customer_name, CONCAT(su.first_name,' ',su.last_name) staff_name
         FROM sales s
         JOIN users u ON u.id=s.created_by_user_id
         LEFT JOIN customers c ON c.id=s.customer_id
         LEFT JOIN users cu ON cu.id=c.user_id
         LEFT JOIN staff st ON st.id=s.staff_id
         LEFT JOIN users su ON su.id=st.user_id
         WHERE s.id=?`,
        [req.params.id]
    );

    if (!sale) {
        return res
            .status(404)
            .json({
                message: 'Sale not found'
            });
    }

    const [items] = await db.query(
        'SELECT * FROM sale_items WHERE sale_id=?',
        [req.params.id]
    );

    const [payments] = await db.query(
        'SELECT * FROM payments WHERE sale_id=?',
        [req.params.id]
    );

    res.json({ ...sale, items, payments });
}

export async function voidSale(req, res) {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [[sale]] = await conn.query(
            'SELECT * FROM sales WHERE id=? FOR UPDATE',
            [req.params.id]
        );

        if (!sale) {
            await conn.rollback();
            return res
                .status(404)
                .json({
                    message: 'Sale not found'
                });
        }

        if (sale.status !== 'COMPLETED') {
            await conn.rollback();
            return res
                .status(422)
                .json({
                    message: `Only COMPLETED sales can be voided (current: ${sale.status})`
                });
        }

        const [items] = await conn.query(
            "SELECT product_id,quantity FROM sale_items WHERE sale_id=? AND item_type='PRODUCT'",
            [req.params.id]
        );

        for (const item of items) {
            await conn.query(
                'UPDATE products SET stock_quantity=stock_quantity+? WHERE id=?',
                [item.quantity, item.product_id]
            );

            await conn.query(
                "INSERT INTO inventory_transactions (product_id,performed_by_user_id,type,quantity_change,reference_type,reference_id,notes) VALUES (?,?,'RETURN',?,'SALE',?,?)",
                [
                    item.product_id,
                    req.user.id,
                    item.quantity,
                    req.params.id,
                    `Voided ${sale.sale_number}`
                ]
            );
        }

        await conn.query(
            "UPDATE sales SET status='VOIDED' WHERE id=?",
            [req.params.id]
        );

        await conn.query(
            "UPDATE payments SET status='VOIDED' WHERE sale_id=?",
            [req.params.id]
        );

        await conn.commit();

        await audit.log(
            req.user.id,
            'SALE_VOID',
            'sales',
            req.params.id,
            `Voided ${sale.sale_number}`
        );

        res.json({
            message: 'Sale voided and stock reversed'
        });
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
}

export async function refundSale(req, res) {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [[sale]] = await conn.query(
            'SELECT * FROM sales WHERE id=? FOR UPDATE',
            [req.params.id]
        );

        if (!sale) {
            await conn.rollback();
            return res
                .status(404)
                .json({
                    message: 'Sale not found'
                });
        }

        if (sale.status !== 'COMPLETED') {
            await conn.rollback();
            return res
                .status(422)
                .json({
                    message: `Only COMPLETED sales can be refunded (current: ${sale.status})`
                });
        }

        await conn.query(
            "UPDATE sales SET status='REFUNDED' WHERE id=?",
            [req.params.id]
        );

        await conn.query(
            "UPDATE payments SET status='REFUNDED' WHERE sale_id=?",
            [req.params.id]
        );

        await conn.commit();

        await audit.log(
            req.user.id,
            'SALE_REFUND',
            'sales',
            req.params.id,
            `Refunded ${sale.sale_number}`
        );

        res.json({ message: 'Sale refunded' });
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
}

export async function create(req, res) {
    const v = schema.parse(req.body);

    let customerId = null;

    if (v.customerId) {
        customerId = await resolveCustomerId(
            v.customerId
        );

        if (!customerId) {
            return res
                .status(422)
                .json({
                    message: 'Customer not found'
                });
        }
    }

    const c = await db.getConnection();

    try {
        await c.beginTransaction();

        let subtotal = 0;
        let lines = [];

        for (const item of v.items) {
            const table =
                item.itemType === 'PRODUCT'
                    ? 'products'
                    : 'services';

            const [[row]] =
                await c.query(
                    `SELECT id,name,${
                        item.itemType === 'PRODUCT'
                            ? 'selling_price'
                            : 'price'
                    } price,${
                        item.itemType === 'PRODUCT'
                            ? 'stock_quantity'
                            : '1'
                    } stock FROM ${table} WHERE id=? AND is_active=TRUE FOR UPDATE`,
                    [item.id]
                );

            if (!row) {
                throw Object.assign(
                    new Error(
                        'Sale item unavailable'
                    ),
                    {
                        status: 422,
                        expose: true
                    }
                );
            }

            if (
                item.itemType === 'PRODUCT' &&
                row.stock < item.quantity
            ) {
                throw Object.assign(
                    new Error(
                        `Insufficient stock for ${row.name}`
                    ),
                    {
                        status: 422,
                        expose: true
                    }
                );
            }

            const total =
                Number(row.price) *
                    item.quantity -
                item.discountAmount;

            if (total < 0) {
                throw Object.assign(new Error(`Item discount cannot exceed the price of ${row.name}`), { status: 422, expose: true });
            }

            subtotal +=
                Number(row.price) *
                item.quantity;

            lines.push({
                ...item,
                row,
                lineTotal: total
            });
        }

        const total =
            subtotal - v.discountAmount;

        if (total < 0) {
            throw Object.assign(
                new Error(
                    'Discount cannot exceed subtotal'
                ),
                {
                    status: 422,
                    expose: true
                }
            );
        }

        const number = `SAL-${Date.now()}-${Math.floor(
            Math.random() * 1000
        )}`;

        const [sale] =
            await c.query(
                "INSERT INTO sales (sale_number,customer_id,appointment_id,staff_id,created_by_user_id,subtotal,discount_amount,total_amount,status,completed_at) VALUES (?,?,?,?,?,?,?,?,'COMPLETED',NOW())",
                [
                    number,
                    customerId,
                    v.appointmentId || null,
                    v.staffId || null,
                    req.user.id,
                    subtotal,
                    v.discountAmount,
                    total
                ]
            );

        for (const l of lines) {
            await c.query(
                'INSERT INTO sale_items (sale_id,item_type,service_id,product_id,description,quantity,unit_price,discount_amount,line_total) VALUES (?,?,?,?,?,?,?,?,?)',
                [
                    sale.insertId,
                    l.itemType,
                    l.itemType === 'SERVICE'
                        ? l.id
                        : null,
                    l.itemType === 'PRODUCT'
                        ? l.id
                        : null,
                    l.row.name,
                    l.quantity,
                    l.row.price,
                    l.discountAmount,
                    l.lineTotal
                ]
            );

            if (l.itemType === 'PRODUCT') {
                await c.query(
                    'UPDATE products SET stock_quantity=stock_quantity-? WHERE id=?',
                    [
                        l.quantity,
                        l.id
                    ]
                );

                await c.query(
                    "INSERT INTO inventory_transactions (product_id,performed_by_user_id,type,quantity_change,reference_type,reference_id,notes) VALUES (?,?,'SALE',?,'SALE',?,?)",
                    [
                        l.id,
                        req.user.id,
                        -l.quantity,
                        sale.insertId,
                        number
                    ]
                );
            }
        }

        await c.query(
            "INSERT INTO payments (sale_id,payment_method,amount,status,paid_at) VALUES (?,?,?,'PAID',NOW())",
            [
                sale.insertId,
                v.paymentMethod,
                total
            ]
        );

        await c.commit();

        res.status(201).json({
            id: sale.insertId,
            saleNumber: number,
            totalAmount: total
        });
    } catch (e) {
        await c.rollback();
        throw e;
    } finally {
        c.release();
    }
}
