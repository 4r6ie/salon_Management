import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

const registerSchema = z.object({
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    email: z.string().email(),
    password: z.string().min(8),
    phone: z.string().max(30).optional()
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1)
});

const profileSchema = z.object({
    firstName: z.string().min(1).optional(),
    lastName: z.string().min(1).optional(),
    phone: z.string().max(30).nullable().optional(),
    avatarUrl: z.string().url().nullable().optional()
});

export class AuthController {
    constructor({
        database,
        userService,
        jwtSecret
    }) {
        this.db = database;
        this.users = userService;
        this.jwtSecret = jwtSecret;
    }

    issueToken(user) {
        return jwt.sign(
            {
                id: user.id,
                role: user.role,
                email: user.email
            },
            this.jwtSecret,
            {
                expiresIn: '7d'
            }
        );
    }

    register = async (req, res) => {
        const value = registerSchema.parse(req.body);

        const hash = await bcrypt.hash(
            value.password,
            12
        );

        const connection =
            await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [result] =
                await connection.query(
                    "INSERT INTO users (first_name,last_name,email,password_hash,role,phone) VALUES (?,?,?,?, 'CUSTOMER',?)",
                    [
                        value.firstName,
                        value.lastName,
                        value.email.toLowerCase(),
                        hash,
                        value.phone || null
                    ]
                );

            await connection.query(
                'INSERT INTO customers (user_id) VALUES (?)',
                [result.insertId]
            );

            await connection.commit();

            const user =
                await this.users.findProfile(
                    result.insertId
                );

            res.status(201).json({
                token: this.issueToken(user),
                user
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    };

    login = async (req, res) => {
        const value = loginSchema.parse(req.body);

        const [[user]] =
            await this.db.query(
                'SELECT * FROM users WHERE email = ? AND is_active = TRUE',
                [value.email.toLowerCase()]
            );

        if (
            !user ||
            !(await bcrypt.compare(
                value.password,
                user.password_hash
            ))
        ) {
            return res
                .status(401)
                .json({
                    message:
                        'Invalid email or password'
                });
        }

        await this.db.query(
            'UPDATE users SET last_login_at = NOW() WHERE id = ?',
            [user.id]
        );

        res.json({
            token: this.issueToken(user),
            user: await this.users.findProfile(
                user.id
            )
        });
    };

    me = async (req, res) =>
        res.json(
            await this.users.findProfile(
                req.user.id
            )
        );

    updateMe = async (req, res) => {
        const value =
            profileSchema.parse(req.body);

        await this.db.query(
            'UPDATE users SET first_name=COALESCE(?,first_name),last_name=COALESCE(?,last_name),phone=COALESCE(?,phone),avatar_url=COALESCE(?,avatar_url) WHERE id=?',
            [
                value.firstName || null,
                value.lastName || null,
                value.phone ?? null,
                value.avatarUrl ?? null,
                req.user.id
            ]
        );

        res.json(
            await this.users.findProfile(
                req.user.id
            )
        );
    };

    changePassword = async (req, res) => {
        const value = z
            .object({
                currentPassword: z.string().min(1),
                newPassword: z.string().min(8)
            })
            .parse(req.body);

        const [[user]] = await this.db.query(
            'SELECT password_hash FROM users WHERE id=?',
            [req.user.id]
        );

        if (
            !user ||
            !(await bcrypt.compare(
                value.currentPassword,
                user.password_hash
            ))
        ) {
            return res
                .status(401)
                .json({
                    message:
                        'Current password is incorrect'
                });
        }

        const hash = await bcrypt.hash(
            value.newPassword,
            12
        );

        await this.db.query(
            'UPDATE users SET password_hash=? WHERE id=?',
            [hash, req.user.id]
        );

        res.json({ message: 'Password updated' });
    };
}