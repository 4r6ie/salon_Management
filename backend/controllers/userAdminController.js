import bcrypt from 'bcrypt';
import { z } from 'zod';
import db from '../config/db.js';
import { audit } from '../services/audit.js';
import { parsePagination, sendRows } from '../utils/pagination.js';

const createSchema = z.object({
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum(['ADMIN', 'STAFF', 'CUSTOMER', 'MANAGER']).default('CUSTOMER'),
    phone: z.string().max(30).nullable().optional(),
    employeeCode: z.string().max(50).optional(),
    jobTitle: z.string().max(100).optional(),
    isBookable: z.boolean().optional(),
    dateOfBirth: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    gender: z
        .enum(['FEMALE', 'MALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY'])
        .optional(),
    address: z.string().max(500).optional()
});

const updateSchema = z.object({
    firstName: z.string().min(1).max(100).optional(),
    lastName: z.string().min(1).max(100).optional(),
    email: z.string().email().optional(),
    phone: z.string().max(30).nullable().optional(),
    isActive: z.boolean().optional(),
    role: z.enum(['ADMIN', 'STAFF', 'CUSTOMER', 'MANAGER']).optional()
});

const userColumns =
    'id, first_name, last_name, email, role, phone, is_active, last_login_at, created_at';

export async function list(req, res) {
    const { enabled, page, limit, offset, search } = parsePagination(
        req.query,
        { limit: 25 }
    );

    const base = `FROM users u
         LEFT JOIN customers c ON c.user_id=u.id
         LEFT JOIN staff s ON s.user_id=u.id`;

    let where = '';
    let params = [];

    if (search) {
        where = `WHERE u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR s.employee_code LIKE ?`;
        params = [`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`];
    }

    const [[{ total }]] = await db.query(
        `SELECT COUNT(*) total ${base} ${where}`,
        params
    );

    const [rows] = await db.query(
        `SELECT u.${userColumns.replace(/,/g, ',u.')}, c.id customer_id, s.id staff_id ${base} ${where} ORDER BY u.created_at DESC${enabled ? ' LIMIT ? OFFSET ?' : ''}`,
        enabled ? [...params, limit, offset] : params
    );

    sendRows(res, rows, total, page, limit, enabled);
}

export async function create(req, res) {
    const v = createSchema.parse(req.body);

    const hash = await bcrypt.hash(v.password, 12);

    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [r] = await conn.query(
            'INSERT INTO users (first_name,last_name,email,password_hash,role,phone) VALUES (?,?,?,?,?,?)',
            [
                v.firstName,
                v.lastName,
                v.email.toLowerCase(),
                hash,
                v.role,
                v.phone || null
            ]
        );

        const userId = r.insertId;

        if (v.role === 'STAFF' || v.role === 'MANAGER') {
            await conn.query(
                'INSERT INTO staff (user_id,employee_code,job_title,hire_date,is_bookable) VALUES (?,?,?,CURDATE(),?)',
                [
                    userId,
                    v.employeeCode || `STF-${userId}`,
                    v.jobTitle || 'Staff',
                    v.isBookable ?? true
                ]
            );
        } else if (v.role === 'CUSTOMER') {
            await conn.query(
                'INSERT INTO customers (user_id,date_of_birth,gender,address) VALUES (?,?,?,?)',
                [
                    userId,
                    v.dateOfBirth || null,
                    v.gender || null,
                    v.address || null
                ]
            );
        }

        await conn.commit();

        const [[user]] = await db.query(
            `SELECT ${userColumns} FROM users WHERE id=?`,
            [userId]
        );

        res.status(201).json(user);
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
}

export async function update(req, res) {
    const v = updateSchema.parse(req.body);

    const sets = [];
    const params = [];

    if (v.firstName !== undefined) {
        sets.push('first_name=?');
        params.push(v.firstName);
    }

    if (v.lastName !== undefined) {
        sets.push('last_name=?');
        params.push(v.lastName);
    }

    if (v.email !== undefined) {
        sets.push('email=?');
        params.push(v.email.toLowerCase());
    }

    if (v.phone !== undefined) {
        sets.push('phone=?');
        params.push(v.phone);
    }

    if (v.isActive !== undefined) {
        sets.push('is_active=?');
        params.push(v.isActive);
    }

    if (v.role !== undefined) {
        sets.push('role=?');
        params.push(v.role);
    }

    if (!sets.length) {
        return res
            .status(422)
            .json({
                message: 'No fields supplied'
            });
    }

    params.push(req.params.id);

    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [r] = await conn.query(
            `UPDATE users SET ${sets.join(',')} WHERE id=?`,
            params
        );

        if (!r.affectedRows) {
            await conn.rollback();
            return res
                .status(404)
                .json({
                    message: 'User not found'
                });
        }

        if (v.role === 'STAFF' || v.role === 'MANAGER') {
            const [[staff]] = await conn.query(
                'SELECT id FROM staff WHERE user_id=?',
                [req.params.id]
            );

            if (!staff) {
                await conn.query(
                    'INSERT INTO staff (user_id,employee_code,job_title,hire_date,is_bookable) VALUES (?,?,?,CURDATE(),TRUE)',
                    [
                        req.params.id,
                        `STF-${req.params.id}`,
                        'Staff'
                    ]
                );
            }
        }

        if (v.role === 'CUSTOMER') {
            const [[cust]] = await conn.query(
                'SELECT id FROM customers WHERE user_id=?',
                [req.params.id]
            );

            if (!cust) {
                await conn.query(
                    'INSERT INTO customers (user_id) VALUES (?)',
                    [req.params.id]
                );
            }
        }

        await conn.commit();

        await audit.log(
            req.user.id,
            'USER_UPDATE',
            'users',
            req.params.id,
            JSON.stringify(v)
        );

        const [[user]] = await db.query(
            `SELECT ${userColumns} FROM users WHERE id=?`,
            [req.params.id]
        );

        res.json(user);
    } catch (e) {
        await conn.rollback();
        throw e;
    } finally {
        conn.release();
    }
}
