/**
 * SMS gateway client. Supports:
 *  - semaphore (Philippines, https://semaphore.co) — SMS_PROVIDER=semaphore
 *  - twilio — SMS_PROVIDER=twilio
 *  - generic HTTP POST JSON { to, message } — any other gateway
 * When SMS_PROVIDER is missing the service stays disabled and sends are
 * recorded in the outbox as SKIPPED.
 */
export class SmsService {
    constructor(env) {
        this.provider = (env.smsProvider || '').toLowerCase();
        this.enabled = Boolean(this.provider);
        this.senderName = env.smsSenderName || 'Salon';
    }

    get configured() {
        return this.enabled;
    }

    async sendViaSemaphore(to, message) {
        const body = new URLSearchParams({
            apikey: process.env.SEMAPHORE_API_KEY || '',
            number: to,
            message,
            sendername: this.senderName
        });

        const r = await fetch('https://api.semaphore.co/api/v4/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body
        });

        if (!r.ok) {
            throw new Error(`Semaphore responded ${r.status}`);
        }
    }

    async sendViaTwilio(to, message) {
        const sid = process.env.TWILIO_ACCOUNT_SID || '';
        const token = process.env.TWILIO_AUTH_TOKEN || '';
        const from = process.env.TWILIO_FROM_NUMBER || '';

        const auth = Buffer.from(`${sid}:${token}`).toString('base64');

        const r = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
            {
                method: 'POST',
                headers: {
                    Authorization: `Basic ${auth}`,
                    'Content-Type':
                        'application/x-www-form-urlencoded'
                },
                body: new URLSearchParams({
                    To: to,
                    From: from,
                    Body: message
                })
            }
        );

        if (!r.ok) {
            throw new Error(`Twilio responded ${r.status}`);
        }
    }

    async sendViaGeneric(to, message) {
        const url = process.env.SMS_API_URL || '';

        const r = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(process.env.SMS_API_KEY
                    ? { Authorization: `Bearer ${process.env.SMS_API_KEY}` }
                    : {})
            },
            body: JSON.stringify({ to, message, sender: this.senderName })
        });

        if (!r.ok) {
            throw new Error(`SMS gateway responded ${r.status}`);
        }
    }

    /** Send an SMS. Returns { ok, error } — never throws. */
    async send({ to, text }) {
        if (!this.enabled) {
            return { ok: false, skipped: true, error: 'SMS not configured' };
        }

        try {
            if (this.provider === 'semaphore') {
                await this.sendViaSemaphore(to, text);
            } else if (this.provider === 'twilio') {
                await this.sendViaTwilio(to, text);
            } else {
                await this.sendViaGeneric(to, text);
            }

            return { ok: true };
        } catch (e) {
            return { ok: false, error: e.message };
        }
    }
}
