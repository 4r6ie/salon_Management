import { z } from 'zod';
import db from '../config/db.js';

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
    const [rows] = await db.query(
        "SELECT s.*, CONCAT(u.first_name,' ',u.last_name) created_by FROM sales s JOIN users u ON u.id=s.created_by_user_id ORDER BY s.created_at DESC"
    );

    res.json(rows);
}

export async function create(req, res) {
    const v = schema.parse(req.body);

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
                    v.customerId || null,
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
