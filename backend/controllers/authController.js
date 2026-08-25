import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

const resetCodeSchema = z.string().regex(/^\d{6}$/);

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
        jwtSecret,
        mailer = null,
        sms = null
    }) {
        this.db = database;
        this.users = userService;
        this.jwtSecret = jwtSecret;
        this.mailer = mailer;
        this.sms = sms;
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

    /**
     * Request a password reset code for an email.
     * The code is delivered by email (SMTP) and/or SMS when a provider is
     * configured. Without any provider (development mode) the code is
     * returned in the response so the client can complete the flow.
     */
    forgotPassword = async (req, res) => {
        const value = z
            .object({ email: z.string().email() })
            .parse(req.body);

        const email = value.email.toLowerCase();

        const [[user]] = await this.db.query(
            'SELECT id, email, phone FROM users WHERE email = ?',
            [email]
        );

        // Same message whether or not the account exists (no enumeration).
        const message =
            'If that email address is registered, a reset code has been sent.';

        if (!user) return res.json({ message });

        const code = crypto
            .randomInt(100000, 999999)
            .toString();

        const tokenHash = crypto
            .createHash('sha256')
            .update(code)
            .digest('hex');

        await this.db.query(
            'DELETE FROM password_resets WHERE email = ? OR expires_at < NOW()',
            [email]
        );

        await this.db.query(
            'INSERT INTO password_resets (email, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
            [email, tokenHash]
        );

        let delivered = false;

        if (this.mailer?.configured) {
            const r = await this.mailer.send({
                to: user.email,
                subject: 'Your password reset code',
                text: `Your password reset code is ${code}. It expires in 15 minutes.`
            });
            delivered = delivered || r.ok;
        }

        if (this.sms?.configured && user.phone) {
            const r = await this.sms.send({
                to: user.phone,
                text: `Your salon password reset code is ${code}. Expires in 15 minutes.`
            });
            delivered = delivered || r.ok;
        }

        const payload = { message, expiresInMinutes: 15 };

        if (!delivered) {
            payload.code = code;
        }

        res.json(payload);
    };

    resetPassword = async (req, res) => {
        const value = z
            .object({
                email: z.string().email(),
                code: resetCodeSchema,
                newPassword: z.string().min(8)
            })
            .parse(req.body);

        const email = value.email.toLowerCase();

        const tokenHash = crypto
            .createHash('sha256')
            .update(value.code)
            .digest('hex');

        const [[reset]] = await this.db.query(
            'SELECT id FROM password_resets WHERE email = ? AND token_hash = ? AND used_at IS NULL AND expires_at > NOW()',
            [email, tokenHash]
        );

        if (!reset) {
            return res.status(400).json({
                message: 'Invalid or expired reset code'
            });
        }

        const hash = await bcrypt.hash(
            value.newPassword,
            12
        );

        const connection =
            await this.db.getConnection();

        try {
            await connection.beginTransaction();

            await connection.query(
                'UPDATE users SET password_hash=? WHERE email=?',
                [hash, email]
            );

            await connection.query(
                'UPDATE password_resets SET used_at=NOW() WHERE id=?',
                [reset.id]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        res.json({
            message:
                'Password updated. You can now sign in.'
        });
    };
}