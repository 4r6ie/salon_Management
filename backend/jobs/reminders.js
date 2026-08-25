const ACTIVE = "('PENDING','CONFIRMED')";

/**
 * Background job that emails/SMSes appointment reminders.
 * Runs every 5 minutes; each reminder is idempotent via an outbox dedupe
 * key (REM24H-<appointmentId> / REM2H-<appointmentId>) so restarting the
 * server never double-sends.
 */
export class ReminderJob {
    constructor({ database, settings, outbox, intervalMs = 5 * 60 * 1000 }) {
        this.db = database;
        this.settings = settings;
        this.outbox = outbox;
        this.intervalMs = intervalMs;
        this.timer = null;
        this.running = false;
    }

    start() {
        // First pass shortly after boot so restarts still deliver anything
        // missed while the process was down.
        this.timer = setInterval(() => this.run(), this.intervalMs);
        setTimeout(() => this.run(), 15 * 1000);
        console.log('Reminder job started (every 5 min)');
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
    }

    async run() {
        if (this.running) return;
        this.running = true;

        try {
            // Appointments inside the final 2 hours are only reminded once
            // (the 2H pass); the 24H pass covers everything further out.
            await this.sendReminders('24H', 24, 2);
            await this.sendReminders('2H', 2, 0);
        } catch (e) {
            console.error('Reminder job failed:', e.message);
        } finally {
            this.running = false;
        }
    }

    /** Remind everyone whose appointment falls within the lead window. */
    async sendReminders(tag, hours, minHours = 0) {
        const [rows] = await this.db.query(
            `SELECT a.id, a.appointment_number, a.starts_at,
                    CONCAT(cu.first_name,' ',cu.last_name) customer_name,
                    cu.email customer_email, cu.phone customer_phone,
                    sv.name service_name,
                    CONCAT(su.first_name,' ',su.last_name) staff_name
             FROM appointments a
             JOIN customers c ON c.id=a.customer_id
             JOIN users cu ON cu.id=c.user_id
             JOIN services sv ON sv.id=a.service_id
             JOIN staff s ON s.id=a.staff_id
             JOIN users su ON su.id=s.user_id
             WHERE a.status IN ${ACTIVE}
               AND a.starts_at > NOW() + INTERVAL ? HOUR
               AND a.starts_at <= NOW() + INTERVAL ? HOUR`,
            [minHours, hours]
        );

        const salon =
            (await this.settings.get('salon_info')) || {};

        const label = hours === 24 ? 'tomorrow' : 'soon';

        for (const appt of rows) {
            const when = String(appt.starts_at)
                .replace('T', ' ')
                .slice(0, 16);

            const text =
                `Hi ${appt.customer_name}! Reminder from ${salon.name || 'the salon'}: ` +
                `your appointment ${appt.appointment_number} (${appt.service_name} with ${appt.staff_name}) ` +
                `is scheduled for ${when}. See you ${label}!`;

            const smsCreated = await this.outbox.dispatch({
                channel: 'SMS',
                recipient: appt.customer_phone,
                body: text,
                dedupeKey: `REM${tag}-${appt.id}`,
                referenceType: 'REMINDER',
                referenceId: appt.id
            });

            const emailCreated = await this.outbox.dispatch({
                channel: 'EMAIL',
                recipient: appt.customer_email,
                subject: `Appointment reminder — ${appt.appointment_number}`,
                body: text,
                dedupeKey: `REM${tag}-EMAIL-${appt.id}`,
                referenceType: 'REMINDER',
                referenceId: appt.id
            });

            // Mirror the reminder in-app only once (first successful dispatch).
            if (smsCreated || emailCreated) {
                const [[c]] = await this.db.query(
                    'SELECT user_id FROM customers WHERE id=(SELECT customer_id FROM appointments WHERE id=?)',
                    [appt.id]
                );

                if (c?.user_id) {
                    await this.db.query(
                        'INSERT INTO notifications (user_id,title,body) VALUES (?,?,?)',
                        [
                            c.user_id,
                            'Appointment reminder',
                            text.slice(0, 1000)
                        ]
                    );
                }
            }
        }
    }
}
