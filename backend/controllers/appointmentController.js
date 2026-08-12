import { z } from 'zod';
import db from '../config/db.js';
import { customerForUser } from '../services/users.js';

const schema = z.object({
    customerId: z.coerce.number().int().positive().optional(),
    staffId: z.coerce.number().int().positive(),
    serviceId: z.coerce.number().int().positive(),
    startsAt: z
        .string()
        .datetime({ offset: true })
        .or(z.string().datetime({ local: true })),
    customerNotes: z.string().max(2000).optional()
});

/** Format a Date as 'YYYY-MM-DD HH:MM:SS' in the server's local timezone. */
function toLocalDateTime(d) {
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

const query = `SELECT a.*, CONCAT(cu.first_name,' ',cu.last_name) customer_name, CONCAT(su.first_name,' ',su.last_name) staff_name, sv.name service_name FROM appointments a JOIN customers c ON c.id=a.customer_id JOIN users cu ON cu.id=c.user_id JOIN staff s ON s.id=a.staff_id JOIN users su ON su.id=s.user_id JOIN services sv ON sv.id=a.service_id`;

export async function list(req, res) {
    let sql = query;
    let p = [];

    if (req.user.role === 'CUSTOMER') {
        const c = await customerForUser(req.user.id);

        if (!c) return res.json([]);

        sql += ' WHERE a.customer_id=?';
        p = [c.id];
    }

    sql += ' ORDER BY a.starts_at DESC';

    const [rows] = await db.query(sql, p);

    res.json(rows);
}

export async function available(req, res) {
    const v = z
        .object({
            staffId: z.coerce.number().int(),
            serviceId: z.coerce.number().int(),
            date: z
                .string()
                .regex(/^\d{4}-\d{2}-\d{2}$/)
        })
        .parse(req.query);

    const [[service]] = await db.query(
        'SELECT duration_minutes FROM services WHERE id=? AND is_active=TRUE',
        [v.serviceId]
    );

    const [[capable]] = await db.query(
        'SELECT 1 ok FROM staff_services ss JOIN staff s ON s.id=ss.staff_id WHERE ss.staff_id=? AND ss.service_id=? AND s.is_bookable=TRUE',
        [v.staffId, v.serviceId]
    );

    if (!service || !capable) {
        return res
            .status(404)
            .json({
                message: 'Staff or service unavailable'
            });
    }

    const [busy] = await db.query(
        "SELECT starts_at, ends_at FROM appointments WHERE staff_id=? AND DATE(starts_at)=? AND status NOT IN ('CANCELLED','NO_SHOW')",
        [v.staffId, v.date]
    );

    const slots = [];

    for (let h = 9; h < 18; h++) {
        for (const m of [0, 30]) {
            const start = new Date(
                `${v.date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
            );

            const end = new Date(
                start.getTime() +
                    service.duration_minutes * 60000
            );

            if (end.getHours() > 18) continue;

            if (
                !busy.some(
                    b =>
                        start < new Date(b.ends_at) &&
                        end > new Date(b.starts_at)
                )
            ) {
                slots.push(
                    start.toTimeString().slice(0, 5)
                );
            }
        }
    }

    res.json({
        durationMinutes: service.duration_minutes,
        slots
    });
}

export async function create(req, res) {
    const v = schema.parse(req.body);

    let customerId = v.customerId;

    if (req.user.role === 'CUSTOMER') {
        const c = await customerForUser(req.user.id);

        if (!c) {
            return res
                .status(403)
                .json({
                    message: 'No customer profile for this account'
                });
        }

        customerId = c.id;
    }

    if (!customerId) {
        return res
            .status(422)
            .json({
                message: 'customerId is required'
            });
    }

    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [[service]] = await conn.query(
            'SELECT duration_minutes,price FROM services WHERE id=? AND is_active=TRUE',
            [v.serviceId]
        );

        const [[capable]] = await conn.query(
            'SELECT 1 ok FROM staff_services ss JOIN staff st ON st.id=ss.staff_id WHERE ss.staff_id=? AND ss.service_id=? AND st.is_bookable=TRUE',
            [v.staffId, v.serviceId]
        );

        if (!service || !capable) {
            const e = new Error(
                'Selected staff cannot perform this available service'
            );

            e.status = 422;
            e.expose = true;

            throw e;
        }

        const start = new Date(v.startsAt);

        const end = new Date(
            start.getTime() +
                service.duration_minutes * 60000
        );

        const [[overlap]] = await conn.query(
            "SELECT id FROM appointments WHERE staff_id=? AND status NOT IN ('CANCELLED','NO_SHOW') AND starts_at < ? AND ends_at > ? FOR UPDATE",
            [v.staffId, toLocalDateTime(end), toLocalDateTime(start)]
        );

        if (overlap) {
            const e = new Error(
                'This time is no longer available'
            );

            e.status = 409;
            e.expose = true;

            throw e;
        }

        const number = `APT-${Date.now()}-${Math.floor(
            Math.random() * 1000
        )}`;

        const [r] = await conn.query(
            'INSERT INTO appointments (appointment_number,customer_id,staff_id,service_id,starts_at,ends_at,quoted_price,customer_notes) VALUES (?,?,?,?,?,?,?,?)',
            [
                number,
                customerId,
                v.staffId,
                v.serviceId,
                toLocalDateTime(start),
                toLocalDateTime(end),
                service.price,
                v.customerNotes || null
            ]
        );

        await conn.commit();

        res.status(201).json({
            id: r.insertId,
            appointmentNumber: number
        });
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
}

export async function updateStatus(req, res) {
    const v = z
        .object({
            status: z.enum([
                'PENDING',
                'CONFIRMED',
                'IN_PROGRESS',
                'COMPLETED',
                'CANCELLED',
                'NO_SHOW'
            ]),
            cancellationReason: z
                .string()
                .max(500)
                .optional()
        })
        .parse(req.body);

    let sql =
        "UPDATE appointments SET status=?, cancellation_reason=?, cancelled_at=CASE WHEN ?='CANCELLED' THEN NOW() ELSE cancelled_at END WHERE id=?";

    let p = [
        v.status,
        v.cancellationReason || null,
        v.status,
        req.params.id
    ];

    if (req.user.role === 'CUSTOMER') {
        if (v.status !== 'CANCELLED') {
            return res
                .status(403)
                .json({
                    message:
                        'Customers may only cancel their appointments'
                });
        }

        const c = await customerForUser(req.user.id);

        if (!c) {
            return res
                .status(403)
                .json({
                    message: 'No customer profile for this account'
                });
        }

        sql += ' AND customer_id=?';
        p.push(c.id);
    }

    const [r] = await db.query(sql, p);

    if (!r.affectedRows) {
        return res
            .status(404)
            .json({
                message: 'Appointment not found'
            });
    }

    res.json({
        message: 'Appointment updated'
    });
}