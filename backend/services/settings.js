const DEFAULTS = {
    business_hours: {
        open: '09:00',
        close: '18:00',
        slotMinutes: 30,
        closedWeekdays: [0]
    },
    closed_dates: [],
    booking_policy: {
        cancelLeadMinutes: 120,
        rescheduleLeadMinutes: 120
    },
    salon_info: {
        name: 'Salon',
        address: '',
        phone: ''
    }
};

/** Key-value configuration store. JSON values keep the schema stable. */
export class SettingsService {
    constructor(database) {
        this.db = database;
    }

    async all() {
        const [rows] = await this.db.query(
            'SELECT setting_key, setting_value FROM settings'
        );

        const out = {};

        for (const row of rows) {
            try {
                out[row.setting_key] = row.setting_value;
            } catch {
                out[row.setting_key] = null;
            }
        }

        return { ...DEFAULTS, ...out };
    }

    async get(key) {
        const all = await this.all();
        return all[key];
    }

    async set(key, value) {
        await this.db.query(
            'INSERT INTO settings (setting_key, setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',
            [key, JSON.stringify(value)]
        );

        return value;
    }

    /** Business hours plus recurring/weekday closures. */
    async businessHours() {
        return this.get('business_hours');
    }

    /** Specific (holiday) closure dates as ['YYYY-MM-DD', ...]. */
    async closedDates() {
        return this.get('closed_dates');
    }
}

import db from '../config/db.js';
export const settings = new SettingsService(db);
