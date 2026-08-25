import { z } from 'zod';
import db from '../config/db.js';
import { customerForUser } from '../services/users.js';
import { audit } from '../services/audit.js';
import { notifications } from '../services/notifications.js';
import { parsePagination } from '../utils/pagination.js';

const createSchema = z.object({
    appointmentId: z.coerce.number().int().positive(),
    rating: z.coerce.number().int().min(1).max(5),
    comment: z.string().max(1000).optional()
});

const joins = `FROM reviews r
     JOIN appointments a ON a.id=r.appointment_id
     JOIN services sv ON sv.id=a.service_id
     JOIN staff st ON st.id=r.staff_id
     JOIN users su ON su.id=st.user_id
     JOIN customers c ON c.id=r.customer_id
     JOIN users cu ON cu.id=c.user_id`;

const query = `SELECT r.*, sv.name service_name,
        CONCAT(su.first_name,' ',su.last_name) staff_name,
        CONCAT(cu.first_name,' ',cu.last_name) customer_name ${joins}`;

/** POST /reviews — a customer rates one of their COMPLETED appointments. */
export async function create(req, res) {
    const v = createSchema.parse(req.body);

    const c = await customerForUser(req.user.id);

    if (!c) {
        return res
            .status(403)
            .json({ message: 'No customer profile for this account' });
    }

    const [[appt]] = await db.query(
        'SELECT id,customer_id,staff_id,service_id,status FROM appointments WHERE id=?',
        [v.appointmentId]
    );

    if (!appt || appt.customer_id !== c.id) {
        return res
            .status(404)
            .json({ message: 'Appointment not found' });
    }

    if (appt.status !== 'COMPLETED') {
        return res.status(422).json({
            message: 'Only completed appointments can be rated'
        });
    }

    const [[existing]] = await db.query(
        'SELECT id FROM reviews WHERE appointment_id=?',
        [v.appointmentId]
    );

    if (existing) {
        return res
            .status(409)
            .json({ message: 'This appointment has already been rated' });
    }

    await db.query(
        'INSERT INTO reviews (appointment_id,customer_id,staff_id,service_id,rating,comment) VALUES (?,?,?,?,?,?)',
        [
            appt.id,
            c.id,
            appt.staff_id,
            appt.service_id,
            v.rating,
            v.comment || null
        ]
    );

    await audit.log(
        req.user.id,
        'REVIEW_CREATE',
        'reviews',
        appt.id,
        `Rated ${v.rating}/5`
    );

    const [[staffUser]] = await db.query(
        'SELECT user_id FROM staff WHERE id=?',
        [appt.staff_id]
    );

    await notifications.create(
        staffUser?.user_id,
        'New review received',
        `A customer rated your service ${v.rating}/5.${v.comment ? ` "${v.comment}"` : ''}`
    );

    res.status(201).json({ message: 'Review submitted' });
}

/** GET /reviews/mine — the signed-in customer's ratings. */
export async function mine(req, res) {
    const c = await customerForUser(req.user.id);

    if (!c) return res.json([]);

    const [rows] = await db.query(
        `${query} WHERE r.customer_id=? ORDER BY r.created_at DESC`,
        [c.id]
    );

    res.json(rows);
}

/**
 * GET /reviews/summary — average rating per staff member so owners can see
 * who customers love most.
 */
export async function summary(req, res) {
    const [rows] = await db.query(
        `SELECT s.id staff_id,
                CONCAT(u.first_name,' ',u.last_name) staff_name,
                s.job_title,
                COUNT(r.id) review_count,
                COALESCE(AVG(r.rating),0) avg_rating
         FROM staff s
         JOIN users u ON u.id=s.user_id
         LEFT JOIN reviews r ON r.staff_id=s.id
         GROUP BY s.id,u.first_name,u.last_name,s.job_title
         ORDER BY avg_rating DESC, review_count DESC`
    );

    res.json(rows);
}

/** GET /reviews/staff/:staffId — recent reviews for one stylist. */
export async function forStaff(req, res) {
    const [[staff]] = await db.query(
        'SELECT id FROM staff WHERE id=?',
        [req.params.staffId]
    );

    if (!staff) {
        return res.status(404).json({ message: 'Staff not found' });
    }

    const [[stats]] = await db.query(
        'SELECT COUNT(*) review_count, COALESCE(AVG(rating),0) avg_rating FROM reviews WHERE staff_id=?',
        [req.params.staffId]
    );

    const { enabled, page, limit, offset } = parsePagination(req.query, {
        limit: 10
    });

    const [[{ total }]] = await db.query(
        'SELECT COUNT(*) total FROM reviews WHERE staff_id=?',
        [req.params.staffId]
    );

    const [rows] = await db.query(
        `${query} WHERE r.staff_id=? ORDER BY r.created_at DESC${enabled ? ' LIMIT ? OFFSET ?' : ''}`,
        enabled ? [req.params.staffId, limit, offset] : [req.params.staffId]
    );

    if (!enabled) {
        return res.json({ ...stats, reviews: rows });
    }

    res.json({ ...stats, total, page, limit, totalPages: Math.ceil(total / limit), reviews: rows });
}
