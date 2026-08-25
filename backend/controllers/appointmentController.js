import { z } from 'zod';
import db from '../config/db.js';
import {
    customerForUser,
    resolveCustomerId
} from '../services/users.js';
import { settings } from '../services/settings.js';
import { notifications } from '../services/notifications.js';
import { audit } from '../services/audit.js';
import { parsePagination, sendRows } from '../utils/pagination.js';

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

function toLocalDate(d) {
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const joins = `FROM appointments a
     JOIN customers c ON c.id=a.customer_id
     JOIN users cu ON cu.id=c.user_id
     JOIN staff s ON s.id=a.staff_id
     JOIN users su ON su.id=s.user_id
     JOIN services sv ON sv.id=a.service_id`;

const query = `SELECT a.*, CONCAT(cu.first_name,' ',cu.last_name) customer_name, CONCAT(su.first_name,' ',su.last_name) staff_name, sv.name service_name ${joins}`;

const TRANSITIONS = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
    IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
    NO_SHOW: []
};

/** Booking policy defaults; overridable via the settings screen. */
async function bookingPolicy() {
    const p = await settings.get('booking_policy');

    return {
        cancelLeadMinutes: Number(p?.cancelLeadMinutes ?? 120),
        rescheduleLeadMinutes: Number(p?.rescheduleLeadMinutes ?? 120)
    };
}

/** Human-friendly description of a lead time in minutes. */
function leadLabel(minutes) {
    if (minutes % 1440 === 0) {
        const d = minutes / 1440;
        return `${d} day${d > 1 ? 's' : ''}`;
    }

    if (minutes >= 60 && minutes % 60 === 0) {
        return `${minutes / 60} hour${minutes / 60 > 1 ? 's' : ''}`;
    }

    return `${minutes} minutes`;
}

/**
 * Customers must respect the minimum notice period; staff and managers
 * may always override on the customer's behalf.
 */
function violatesLeadTime(startsAt, leadMinutes) {
    if (!leadMinutes || leadMinutes <= 0) return false;

    const start = new Date(startsAt).getTime();

    return start - Date.now() < leadMinutes * 60000;
}

const toMinutes = hm => {
    const [h, m] = String(hm).split(':').map(Number);
    return h * 60 + (m || 0);
};

/** Load the salon's open/close time, slot length, and closed days/dates. */
async function businessRules() {
    const [businessHours, closedDates] = await Promise.all([
        settings.businessHours(),
        settings.closedDates()
    ]);

    return {
        openMinutes: toMinutes(businessHours.open || '09:00'),
        closeMinutes: toMinutes(businessHours.close || '18:00'),
        slotMinutes: Number(businessHours.slotMinutes || 30),
        closedWeekdays: new Set(
            (businessHours.closedWeekdays || []).map(Number)
        ),
        closedDates: new Set(closedDates || [])
    };
}

/** True if the salon is closed on the given local date string. */
function isClosedOn(dateString, rules) {
    const d = new Date(dateString + 'T00:00:00');

    return (
        rules.closedDates.has(dateString) ||
        rules.closedWeekdays.has(d.getDay())
    );
}

/** True if the given local start/end fall within the configured hours. */
function isWithinBusinessHours(start, end, rules) {
    const startMin = start.getHours() * 60 + start.getMinutes();
    const endMin = end.getHours() * 60 + end.getMinutes();

    return (
        startMin >= rules.openMinutes && endMin <= rules.closeMinutes
    );
}

/** Does the staff have approved leave covering the given local date? */
async function staffOnLeave(staffId, dateString) {
    const [[row]] = await db.query(
        'SELECT 1 ok FROM staff_leaves WHERE staff_id=? AND start_date<=? AND end_date>=?',
        [staffId, dateString, dateString]
    );

    return Boolean(row);
}

export async function list(req, res) {
    const { enabled, page, limit, offset, search } = parsePagination(
        req.query,
        { limit: 25 }
    );

    const conditions = [];
    const params = [];

    if (req.user.role === 'CUSTOMER') {
        const c = await customerForUser(req.user.id);

        if (!c) {
            return enabled
                ? res.json({ rows: [], total: 0, page, limit, totalPages: 0 })
                : res.json([]);
        }

        conditions.push('a.customer_id=?');
        params.push(c.id);
    }

    if (search) {
        conditions.push(
            `(a.appointment_number LIKE ? OR cu.first_name LIKE ? OR cu.last_name LIKE ? OR su.first_name LIKE ? OR su.last_name LIKE ? OR sv.name LIKE ?)`
        );

        const like = `%${search}%`;
        params.push(like, like, like, like, like, like);
    }

    const where = conditions.length
        ? 'WHERE ' + conditions.join(' AND ')
        : '';

    const [[{ total }]] = await db.query(
        `SELECT COUNT(*) total ${joins} ${where}`,
        params
    );

    const [rows] = await db.query(
        `${query} ${where} ORDER BY a.starts_at DESC${enabled ? ' LIMIT ? OFFSET ?' : ''}`,
        enabled ? [...params, limit, offset] : params
    );

    sendRows(res, rows, total, page, limit, enabled);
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

    const rules = await businessRules();

    if (v.date < toLocalDate(new Date())) {
        return res.json({ durationMinutes: service.duration_minutes, slots: [] });
    }

    if (isClosedOn(v.date, rules)) {
        return res.json({ durationMinutes: service.duration_minutes, slots: [] });
    }

    if (await staffOnLeave(v.staffId, v.date)) {
        return res.json({ durationMinutes: service.duration_minutes, slots: [] });
    }

    const [busy] = await db.query(
        "SELECT starts_at, ends_at FROM appointments WHERE staff_id=? AND DATE(starts_at)=? AND status NOT IN ('CANCELLED','NO_SHOW')",
        [v.staffId, v.date]
    );

    const slots = [];
    const now = Date.now();
    const isToday = v.date === toLocalDate(new Date());

    for (
        let m = rules.openMinutes;
        m + service.duration_minutes <= rules.closeMinutes;
        m += rules.slotMinutes
    ) {
        const start = new Date(`${v.date}T00:00:00`);
        start.setMinutes(start.getMinutes() + m);

        const end = new Date(
            start.getTime() + service.duration_minutes * 60000
        );

        if (isToday && start.getTime() < now) continue;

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

    res.json({
        durationMinutes: service.duration_minutes,
        slots
    });
}

export async function getOne(req, res) {
    let sql = query + ' WHERE a.id=?';
    let p = [req.params.id];

    if (req.user.role === 'CUSTOMER') {
        const c = await customerForUser(req.user.id);

        if (!c) {
            return res
                .status(404)
                .json({
                    message: 'Appointment not found'
                });
        }

        sql += ' AND a.customer_id=?';
        p.push(c.id);
    }

    const [[row]] = await db.query(sql, p);

    if (!row) {
        return res
            .status(404)
            .json({
                message: 'Appointment not found'
            });
    }

    res.json(row);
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

    const resolved = await resolveCustomerId(
        customerId
    );

    if (!resolved) {
        return res
            .status(422)
            .json({
                message: 'Customer not found'
            });
    }

    customerId = resolved;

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

        if (start.getTime() < Date.now()) {
            throw Object.assign(
                new Error(
                    'Cannot book in the past'
                ),
                {
                    status: 422,
                    expose: true
                }
            );
        }

        const rules = await businessRules();
        const dateString = toLocalDate(start);

        if (!isWithinBusinessHours(start, end, rules)) {
            throw Object.assign(
                new Error(
                    'Appointments must fall within the configured business hours'
                ),
                {
                    status: 422,
                    expose: true
                }
            );
        }

        if (isClosedOn(dateString, rules)) {
            throw Object.assign(
                new Error(
                    'The salon is closed on this day'
                ),
                {
                    status: 422,
                    expose: true
                }
            );
        }

        if (await staffOnLeave(v.staffId, dateString)) {
            throw Object.assign(
                new Error(
                    'This staff member is on leave that day'
                ),
                {
                    status: 422,
                    expose: true
                }
            );
        }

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

        const [[customer]] = await db.query(
            'SELECT user_id FROM customers WHERE id=?',
            [customerId]
        );

        await notifications.create(
            customer?.user_id,
            'Appointment booked',
            `Your appointment ${number} has been booked for ${toLocalDateTime(start)}.`
        );

        const [[newAppointment]] = await db.query(query + ' WHERE a.id=?', [r.insertId]);

        if (global.io && newAppointment) {
            global.emitToUser(global.io, customer?.user_id, 'appointment:created', newAppointment);
            const [[staff]] = await db.query('SELECT user_id FROM staff WHERE id=?', [v.staffId]);
            if (staff?.user_id) {
                global.emitToUser(global.io, staff.user_id, 'appointment:created', newAppointment);
            }
        }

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

export async function reschedule(req, res) {
    const v = z
        .object({
            startsAt: z
                .string()
                .datetime({ offset: true })
                .or(
                    z.string().datetime({ local: true })
                )
        })
        .parse(req.body);

    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [[appt]] = await conn.query(
            'SELECT * FROM appointments WHERE id=? FOR UPDATE',
            [req.params.id]
        );

        if (!appt) {
            await conn.rollback();
            return res
                .status(404)
                .json({
                    message: 'Appointment not found'
                });
        }

        if (req.user.role === 'CUSTOMER') {
            const c = await customerForUser(req.user.id);

            if (!c || appt.customer_id !== c.id) {
                await conn.rollback();
                return res
                    .status(403)
                    .json({
                        message:
                            'Not your appointment'
                    });
            }
        }

        if (
            !['PENDING', 'CONFIRMED'].includes(
                appt.status
            )
        ) {
            await conn.rollback();
            return res
                .status(422)
                .json({
                    message:
                        'Only PENDING or CONFIRMED appointments can be rescheduled'
                });
        }

        const policy = await bookingPolicy();

        if (
            req.user.role === 'CUSTOMER' &&
            violatesLeadTime(appt.starts_at, policy.rescheduleLeadMinutes)
        ) {
            await conn.rollback();
            return res
                .status(422)
                .json({
                    message: `Rescheduling must be done at least ${leadLabel(policy.rescheduleLeadMinutes)} before the appointment. Please contact the salon for assistance.`
                });
        }

        const start = new Date(v.startsAt);

        const [[service]] = await conn.query(
            'SELECT duration_minutes FROM services WHERE id=?',
            [appt.service_id]
        );

        const end = new Date(
            start.getTime() +
                service.duration_minutes * 60000
        );

        if (start.getTime() < Date.now()) {
            await conn.rollback();
            return res
                .status(422)
                .json({
                    message:
                        'Cannot book in the past'
                });
        }

        const rules = await businessRules();
        const dateString = toLocalDate(start);

        if (!isWithinBusinessHours(start, end, rules)) {
            await conn.rollback();
            return res
                .status(422)
                .json({
                    message: 'Appointments must fall within business hours'
                });
        }

        if (isClosedOn(dateString, rules)) {
            await conn.rollback();
            return res
                .status(422)
                .json({
                    message: 'The salon is closed on this day'
                });
        }

        if (await staffOnLeave(appt.staff_id, dateString)) {
            await conn.rollback();
            return res
                .status(422)
                .json({
                    message: 'This staff member is on leave that day'
                });
        }

        const [[overlap]] = await conn.query(
            "SELECT id FROM appointments WHERE staff_id=? AND id<>? AND status NOT IN ('CANCELLED','NO_SHOW') AND starts_at < ? AND ends_at > ? FOR UPDATE",
            [
                appt.staff_id,
                appt.id,
                toLocalDateTime(end),
                toLocalDateTime(start)
            ]
        );

        if (overlap) {
            await conn.rollback();
            return res
                .status(409)
                .json({
                    message:
                        'This time is no longer available'
                });
        }

        await conn.query(
            'UPDATE appointments SET starts_at=?, ends_at=? WHERE id=?',
            [
                toLocalDateTime(start),
                toLocalDateTime(end),
                appt.id
            ]
        );

        await conn.commit();

        const [[customer]] = await db.query(
            'SELECT user_id FROM customers WHERE id=?',
            [appt.customer_id]
        );

        await notifications.create(
            customer?.user_id,
            'Appointment rescheduled',
            `Your appointment ${appt.appointment_number} was moved to ${toLocalDateTime(start)}.`
        );

        await audit.log(
            req.user.id,
            'APPOINTMENT_RESCHEDULE',
            'appointments',
            appt.id,
            `Moved to ${toLocalDateTime(start)}`
        );

        const [[updatedAppointment]] = await db.query(query + ' WHERE a.id=?', [appt.id]);

        if (global.io && updatedAppointment) {
            global.emitToUser(global.io, customer?.user_id, 'appointment:updated', updatedAppointment);
            const [[staff]] = await db.query('SELECT user_id FROM staff WHERE id=?', [appt.staff_id]);
            if (staff?.user_id) {
                global.emitToUser(global.io, staff.user_id, 'appointment:updated', updatedAppointment);
            }
        }

        res.json({
            message: 'Appointment rescheduled'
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

    const [[current]] = await db.query(
        'SELECT * FROM appointments WHERE id=?',
        [req.params.id]
    );

    if (!current) {
        return res
            .status(404)
            .json({
                message: 'Appointment not found'
            });
    }

    if (req.user.role === 'CUSTOMER') {
        if (v.status !== 'CANCELLED') {
            return res
                .status(403)
                .json({
                    message:
                        'Customers may only cancel their appointments'
                });
        }

        if (
            !['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(
                current.status
            )
        ) {
            return res
                .status(422)
                .json({
                    message: `Cannot cancel an appointment in ${current.status} status`
                });
        }

        const c = await customerForUser(req.user.id);

        if (!c) {
            return res
                .status(403)
                .json({
                    message:
                        'No customer profile for this account'
                });
        }

        const policy = await bookingPolicy();

        if (violatesLeadTime(current.starts_at, policy.cancelLeadMinutes)) {
            return res.status(422).json({
                message: `Cancellations must be made at least ${leadLabel(policy.cancelLeadMinutes)} before the appointment. Please contact the salon for assistance.`
            });
        }

        const [r] = await db.query(
            'UPDATE appointments SET status=?, cancellation_reason=?, cancelled_at=NOW() WHERE id=? AND customer_id=?',
            [
                v.status,
                v.cancellationReason || null,
                req.params.id,
                c.id
            ]
        );

        if (!r.affectedRows) {
            return res
                .status(404)
                .json({
                    message: 'Appointment not found'
                });
        }

        await audit.log(
            req.user.id,
            'APPOINTMENT_STATUS',
            'appointments',
            req.params.id,
            `Customer set status to ${v.status}`
        );

        return res.json({
            message: 'Appointment updated'
        });
    }

    const allowed = TRANSITIONS[current.status] || [];

    if (!allowed.includes(v.status)) {
        return res
            .status(422)
            .json({
                message: `Cannot change appointment from ${current.status} to ${v.status}`
            });
    }

    await db.query(
        "UPDATE appointments SET status=?, cancellation_reason=?, cancelled_at=CASE WHEN ?='CANCELLED' THEN NOW() ELSE cancelled_at END WHERE id=?",
        [
            v.status,
            v.cancellationReason || null,
            v.status,
            req.params.id
        ]
    );

    await audit.log(
        req.user.id,
        'APPOINTMENT_STATUS',
        'appointments',
        req.params.id,
        `${current.status} → ${v.status}`
    );

    const [[customer]] = await db.query(
        'SELECT user_id FROM customers WHERE id=?',
        [current.customer_id]
    );

    await notifications.create(
        customer?.user_id,
        'Appointment status updated',
        `Your appointment ${current.appointment_number} is now ${v.status}.`
    );

    const [[updatedAppointment]] = await db.query(query + ' WHERE a.id=?', [current.id]);

    if (global.io && updatedAppointment) {
        global.emitToUser(global.io, customer?.user_id, 'appointment:updated', updatedAppointment);
        const [[staff]] = await db.query('SELECT user_id FROM staff WHERE id=?', [current.staff_id]);
        if (staff?.user_id) {
            global.emitToUser(global.io, staff.user_id, 'appointment:updated', updatedAppointment);
        }
        global.emitToRole(global.io, 'ADMIN', 'appointment:updated', updatedAppointment);
        global.emitToRole(global.io, 'MANAGER', 'appointment:updated', updatedAppointment);
    }

    res.json({ message: 'Appointment updated' });
}
