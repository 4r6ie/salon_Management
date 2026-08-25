import nodemailer from 'nodemailer';

/**
 * SMTP email via Nodemailer. Configured entirely through environment
 * variables; when SMTP_HOST is missing the service stays disabled and every
 * send is recorded in the outbox as SKIPPED instead of failing silently.
 */
export class Mailer {
    constructor(env) {
        this.from = env.smtpFrom || env.smtpUser || 'salon@localhost';
        this.enabled = Boolean(env.smtpHost);

        this.transporter = this.enabled
            ? nodemailer.createTransport({
                  host: env.smtpHost,
                  port: env.smtpPort || 587,
                  secure: Number(env.smtpPort) === 465,
                  auth: env.smtpUser
                      ? {
                            user: env.smtpUser,
                            pass: env.smtpPass
                        }
                      : undefined
              })
            : null;
    }

    get configured() {
        return this.enabled;
    }

    /** Send an email. Returns { ok, error } — never throws. */
    async send({ to, subject, text }) {
        if (!this.enabled) {
            return { ok: false, skipped: true, error: 'SMTP not configured' };
        }

        try {
            await this.transporter.sendMail({
                from: this.from,
                to,
                subject,
                text
            });

            return { ok: true };
        } catch (e) {
            return { ok: false, error: e.message };
        }
    }
}
