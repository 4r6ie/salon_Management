import { z } from 'zod';
import db from '../config/db.js';

const listQuery = `SELECT sv.id,sv.name,sv.category,sv.duration_minutes,sv.price FROM staff_services ss JOIN services sv ON sv.id=ss.service_id`;

export async function listServices(req, res) {
    const [[staff]] = await db.query(
        'SELECT id FROM staff WHERE id=?',
        [req.params.staffId]
    );

    if (!staff) {
        return res
            .status(404)
            .json({
                message: 'Staff not found'
            });
    }

    const [rows] = await db.query(
        `${listQuery} WHERE ss.staff_id=? ORDER BY sv.name`,
        [req.params.staffId]
    );

    res.json(rows);
}

export async function listCapableStaff(req, res) {
    const v = z
        .object({
            serviceId: z.coerce
                .number()
                .int()
                .positive()
        })
        .parse(req.query);

    const [[service]] = await db.query(
        'SELECT id FROM services WHERE id=? AND is_active=TRUE',
        [v.serviceId]
    );

    if (!service) {
        return res
            .status(404)
            .json({
                message: 'Service not found'
            });
    }

    const [rows] = await db.query(
        `SELECT s.id,u.first_name,u.last_name,u.email,s.job_title,s.employee_code FROM staff_services ss JOIN staff s ON s.id=ss.staff_id JOIN users u ON u.id=s.user_id WHERE ss.service_id=? AND s.is_bookable=TRUE ORDER BY u.first_name`,
        [v.serviceId]
    );

    res.json(rows);
}

export async function assignServices(req, res) {
    const v = z
        .object({
            serviceIds: z
                .array(z.coerce.number().int().positive())
                .min(1)
        })
        .parse(req.body);

    const [[staff]] = await db.query(
        'SELECT id FROM staff WHERE id=?',
        [req.params.staffId]
    );

    if (!staff) {
        return res
            .status(404)
            .json({
                message: 'Staff not found'
            });
    }

    const placeholders = v.serviceIds
        .map(() => '?')
        .join(',');

    const [[existing]] = await db.query(
        `SELECT COUNT(*) n FROM services WHERE id IN (${placeholders})`,
        v.serviceIds
    );

    if (existing.n !== v.serviceIds.length) {
        return res
            .status(422)
            .json({
                message:
                    'One or more services do not exist'
            });
    }

    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const values = v.serviceIds
            .map(() => '(?,?)')
            .join(',');

        const params = v.serviceIds.flatMap(sid => [
            req.params.staffId,
            sid
        ]);

        await conn.query(
            `INSERT IGNORE INTO staff_services (staff_id,service_id) VALUES ${values}`,
            params
        );

        await conn.commit();

        const [rows] = await conn.query(
            `${listQuery} WHERE ss.staff_id=? ORDER BY sv.name`,
            [req.params.staffId]
        );

        res.json(rows);
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
}

export async function removeService(req, res) {
    const [r] = await db.query(
        'DELETE FROM staff_services WHERE staff_id=? AND service_id=?',
        [req.params.staffId, req.params.serviceId]
    );

    if (!r.affectedRows) {
        return res
            .status(404)
            .json({
                message:
                    'Service is not assigned to this staff'
            });
    }

    res.json({
        message: 'Service removed'
    });
}
