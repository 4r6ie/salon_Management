/**
 * Outbound message log + dispatcher. Every email/SMS attempt is persisted so
 * delivery can be audited even when no provider is configured yet.
 * `dedupeKey` makes reminders/confirmations idempotent (unique index).
 */
export class OutboxService {
    constructor(database, mailer, sms) {
        this.db = database;
        this.mailer = mailer;
        this.sms = sms;
    }

    /**
     * Queue then deliver one message. Returns true when a new row was
     * created; false when suppressed by dedupe key or invalid input.
     */
    async dispatch({
        channel,
        recipient,
        subject = null,
        body,
        dedupeKey = null,
        referenceType = null,
        referenceId = null
    }) {
        if (!recipient || !body) return false;

        try {
            const [r] = await this.db.query(
                'INSERT INTO outbox (channel,recipient,subject,body,status,dedupe_key,reference_type,reference_id) VALUES (?,?,?,?,\'QUEUED\',?,?,?)',
                [
                    channel,
                    recipient,
                    subject,
                    body.slice(0, 2000),
                    dedupeKey,
                    referenceType,
                    referenceId
                ]
            );

            const id = r.insertId;

            const result =
                channel === 'EMAIL'
                    ? await this.mailer.send({ to: recipient, subject: subject || body.slice(0, 100), text: body })
                    : await this.sms.send({ to: recipient, text: body });

            await this.db.query(
                "UPDATE outbox SET status=?, error=?, sent_at=CASE WHEN ?='SENT' THEN NOW() ELSE NULL END WHERE id=?",
                [
                    result.ok ? 'SENT' : result.skipped ? 'SKIPPED' : 'FAILED',
                    result.ok ? null : (result.error || 'Unknown error').slice(0, 500),
                    result.ok ? 'SENT' : '',
                    id
                ]
            );

            return true;
        } catch (e) {
            if (e && e.code === 'ER_DUP_ENTRY') return false;

            console.error('Outbox dispatch failed:', e.message);
            return false;
        }
    }

    /** Recent attempts for the admin settings screen. */
    async recent(limit = 50) {
        const [rows] = await this.db.query(
            'SELECT id,channel,recipient,subject,status,error,sent_at,created_at FROM outbox ORDER BY id DESC LIMIT ?',
            [limit]
        );

        return rows;
    }
}
