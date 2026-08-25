import { z } from 'zod';
import db from '../config/db.js';
import { audit } from '../services/audit.js';
import { parsePagination } from '../utils/pagination.js';

// ---------------------------------------------------------------------------
// Suppliers

const supplierSchema = z.object({
    name: z.string().min(1).max(150),
    contactPerson: z.string().max(150).optional(),
    phone: z.string().max(30).optional(),
    email: z.string().email().optional(),
    address: z.string().max(500).optional(),
    notes: z.string().max(500).optional()
});

export async function listSuppliers(req, res) {
    const [rows] = await db.query(
        'SELECT * FROM suppliers ORDER BY is_active DESC, name'
    );

    res.json(rows);
}

export async function createSupplier(req, res) {
    const v = supplierSchema.parse(req.body);

    try {
        const [r] = await db.query(
            'INSERT INTO suppliers (name,contact_person,phone,email,address,notes) VALUES (?,?,?,?,?,?)',
        [v.name, v.contactPerson || null, v.phone || null, v.email || null, v.address || null, v.notes || null]
        );

        await audit.log(
            req.user.id,
            'SUPPLIER_CREATE',
            'suppliers',
            r.insertId,
            v.name
        );

        res.status(201).json({ id: r.insertId });
    } catch (e) {
        if (e && e.code === 'ER_DUP_ENTRY') {
            return res
                .status(409)
                .json({ message: 'A supplier with this name already exists' });
        }

        throw e;
    }
}

export async function updateSupplier(req, res) {
    const v = supplierSchema.partial().parse(req.body);

    const [r] = await db.query(
        'UPDATE suppliers SET name=COALESCE(?,name),contact_person=COALESCE(?,contact_person),phone=COALESCE(?,phone),email=COALESCE(?,email),address=COALESCE(?,address),notes=COALESCE(?,notes) WHERE id=?',
        [
            v.name || null,
            v.contactPerson ?? null,
            v.phone ?? null,
            v.email ?? null,
            v.address ?? null,
            v.notes ?? null,
            req.params.id
        ]
    );

    if (!r.affectedRows) {
        return res.status(404).json({ message: 'Supplier not found' });
    }

    await audit.log(
        req.user.id,
        'SUPPLIER_UPDATE',
        'suppliers',
        req.params.id,
        Object.keys(v).join(',')
    );

    res.json({ message: 'Supplier updated' });
}

/** Deactivate instead of delete when purchases exist (history must survive). */
export async function deleteSupplier(req, res) {
    const [[{ po_count }]] = await db.query(
        'SELECT COUNT(*) po_count FROM purchase_orders WHERE supplier_id=?',
        [req.params.id]
    );

    if (po_count > 0) {
        const [r] = await db.query(
            'UPDATE suppliers SET is_active=FALSE WHERE id=?',
            [req.params.id]
        );

        if (!r.affectedRows) {
            return res.status(404).json({ message: 'Supplier not found' });
        }

        return res.json({
            message: 'Supplier has purchase history and was deactivated instead'
        });
    }

    const [r] = await db.query('DELETE FROM suppliers WHERE id=?', [
        req.params.id
    ]);

    if (!r.affectedRows) {
        return res.status(404).json({ message: 'Supplier not found' });
    }

    await audit.log(
        req.user.id,
        'SUPPLIER_DELETE',
        'suppliers',
        req.params.id,
        null
    );

    res.json({ message: 'Supplier deleted' });
}

// ---------------------------------------------------------------------------
// Purchase orders

const poSchema = z.object({
    supplierId: z.coerce.number().int().positive(),
    notes: z.string().max(500).optional(),
    items: z
        .array(
            z.object({
                productId: z.coerce.number().int().positive(),
                quantity: z.coerce.number().int().positive(),
                unitCost: z.coerce.number().min(0)
            })
        )
        .min(1)
});

const poJoins = `FROM purchase_orders po
     JOIN suppliers sp ON sp.id=po.supplier_id`;

const poQuery = `SELECT po.*, sp.name supplier_name ${poJoins}`;

export async function list(req, res) {
    const { enabled, page, limit, offset, search } = parsePagination(
        req.query,
        { limit: 25 }
    );

    let where = '';
    let params = [];

    if (search) {
        where = 'WHERE po.po_number LIKE ? OR sp.name LIKE ?';
        params = [`%${search}%`, `%${search}%`];
    }

    const [[{ total }]] = await db.query(
        `SELECT COUNT(*) total ${poJoins} ${where}`,
        params
    );

    const [rows] = await db.query(
        `${poQuery} ${where} ORDER BY po.created_at DESC${enabled ? ' LIMIT ? OFFSET ?' : ''}`,
        enabled ? [...params, limit, offset] : params
    );

    if (!enabled) return res.json(rows);

    res.json({
        rows,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
    });
}

export async function getOne(req, res) {
    const [[po]] = await db.query(poQuery + ' WHERE po.id=?', [
        req.params.id
    ]);

    if (!po) {
        return res.status(404).json({ message: 'Purchase order not found' });
    }

    const [items] = await db.query(
        `SELECT poi.*, p.name product_name, p.sku
         FROM purchase_order_items poi
         JOIN products p ON p.id=poi.product_id
         WHERE poi.po_id=?`,
        [req.params.id]
    );

    res.json({ ...po, items });
}

export async function create(req, res) {
    const v = poSchema.parse(req.body);

    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        // Compute line totals server-side; never trust client math.
        let total = 0;
        const lines = [];

        for (const item of v.items) {
            const [[product]] = await conn.query(
                'SELECT id,name,cost_price FROM products WHERE id=? AND is_active=TRUE',
                [item.productId]
            );

            if (!product) {
                throw Object.assign(
                    new Error('Product unavailable'),
                    { status: 422, expose: true }
                );
            }

            const lineTotal = item.quantity * item.unitCost;
            total += lineTotal;

            lines.push({ ...item, name: product.name, lineTotal });
        }

        const number = `PO-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        const [po] = await conn.query(
            "INSERT INTO purchase_orders (po_number,supplier_id,status,total_cost,notes,created_by_user_id) VALUES (?,?,'DRAFT',?,?,?)",
            [number, v.supplierId, total, v.notes || null, req.user.id]
        );

        for (const l of lines) {
            await conn.query(
                'INSERT INTO purchase_order_items (po_id,product_id,quantity,unit_cost,line_total) VALUES (?,?,?,?,?)',
                [po.insertId, l.productId, l.quantity, l.unitCost, l.lineTotal]
            );
        }

        await conn.commit();

        await audit.log(
            req.user.id,
            'PURCHASE_CREATE',
            'purchase_orders',
            po.insertId,
            `${number} (${lines.length} items)`
        );

        res.status(201).json({
            id: po.insertId,
            poNumber: number,
            totalCost: total
        });
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
}

/**
 * Receiving a purchase order stocks everything in at once: product quantities
 * increase, a STOCK_IN inventory transaction is recorded per line, and the
 * product's cost price tracks the latest purchase cost.
 */
export async function receive(req, res) {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [[po]] = await conn.query(
            'SELECT * FROM purchase_orders WHERE id=? FOR UPDATE',
            [req.params.id]
        );

        if (!po) {
            await conn.rollback();
            return res
                .status(404)
                .json({ message: 'Purchase order not found' });
        }

        if (po.status !== 'DRAFT') {
            await conn.rollback();
            return res.status(422).json({
                message: `Only DRAFT purchase orders can be received (current: ${po.status})`
            });
        }

        const [items] = await conn.query(
            'SELECT product_id,quantity,unit_cost FROM purchase_order_items WHERE po_id=?',
            [po.id]
        );

        for (const item of items) {
            await conn.query(
                'UPDATE products SET stock_quantity=stock_quantity+?, cost_price=? WHERE id=?',
                [item.quantity, item.unit_cost, item.product_id]
            );

            await conn.query(
                "INSERT INTO inventory_transactions (product_id,performed_by_user_id,type,quantity_change,reference_type,reference_id,notes) VALUES (?,?,'STOCK_IN',?,'PURCHASE',?,?)",
                [
                    item.product_id,
                    req.user.id,
                    item.quantity,
                    po.id,
                    `Received ${po.po_number}`
                ]
            );
        }

        await conn.query(
            "UPDATE purchase_orders SET status='RECEIVED',received_at=NOW(),received_by_user_id=? WHERE id=?",
            [req.user.id, po.id]
        );

        await conn.commit();

        await audit.log(
            req.user.id,
            'PURCHASE_RECEIVE',
            'purchase_orders',
            po.id,
            `Received ${po.po_number} (${items.length} items)`
        );

        res.json({ message: 'Purchase received and stocked in' });
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
}

export async function cancel(req, res) {
    const [r] = await db.query(
        "UPDATE purchase_orders SET status='CANCELLED' WHERE id=? AND status='DRAFT'",
        [req.params.id]
    );

    if (!r.affectedRows) {
        return res.status(422).json({
            message: 'Only DRAFT purchase orders can be cancelled'
        });
    }

    await audit.log(
        req.user.id,
        'PURCHASE_CANCEL',
        'purchase_orders',
        req.params.id,
        null
    );

    res.json({ message: 'Purchase order cancelled' });
}
