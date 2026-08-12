import 'dotenv/config';
const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
for (const key of required) if (!process.env[key]) throw new Error(`Missing environment variable: ${key}`);
const origins=process.env.CORS_ORIGIN?.split(',').map(x => x.trim());
export default { port: Number(process.env.PORT || 5000), db: { host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD || '', database: process.env.DB_NAME, waitForConnections: true, connectionLimit: 10 }, jwtSecret: process.env.JWT_SECRET, corsOrigin: !origins || origins.includes('*') ? true : origins };
