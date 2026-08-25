import 'dotenv/config';

const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];

for (const key of required) {
    if (!process.env[key]) {
        throw new Error(`Missing environment variable: ${key}`);
    }
}

const origins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map(x => x.trim())
    .filter(Boolean);

export default {
    port: Number(process.env.PORT || 5000),
    db: {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME
    },
    jwtSecret: process.env.JWT_SECRET,
    corsOrigin: origins.includes('*') ? true : origins,
    admin: {
        email: process.env.ADMIN_EMAIL || 'admin@salon.local',
        password: process.env.ADMIN_PASSWORD || ''
    },
    seedDemoData: String(process.env.SEED_DEMO_DATA).toLowerCase() === 'true',
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: Number(process.env.SMTP_PORT || 587),
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
    smtpFrom: process.env.SMTP_FROM || '',
    smsProvider: process.env.SMS_PROVIDER || '',
    smsSenderName: process.env.SMS_SENDER_NAME || 'Salon'
};
