import db from './config/db.js';
import env from './config/env.js';
import bcrypt from 'bcrypt';
import { SalonApplication } from './app.js';
import createAuthRouter from './routes/auth.js';
import createResourceRouter from './routes/resources.js';
import userAdminRouter from './routes/users.js';
import appointments from './routes/appointments.js';
import sales from './routes/sales.js';
import inventory from './routes/inventory.js';
import payments from './routes/payments.js';
import reports from './routes/reports.js';
import staffServices from './routes/staffServices.js';
import { AuthController } from './controllers/authController.js';
import { ResourceController, ResourceService } from './controllers/resourceController.js';
import { UserService } from './services/users.js';

/**
 * The dev seed file ships a plaintext password for the single seed user
 * (so the repo contains no hashes). On boot, find any password_hash that is
 * not already bcrypt (doesn't start with '$2') and replace it with a real hash.
 * This means: seed file = plaintext, database = hashed.
 */
async function normalizeSeedPasswords() {
    const [rows] = await db.query(
        "SELECT id, password_hash FROM users WHERE password_hash NOT LIKE '$2%'"
    );

    for (const row of rows) {
        const hash = await bcrypt.hash(
            row.password_hash,
            12
        );

        await db.query(
            'UPDATE users SET password_hash=? WHERE id=?',
            [hash, row.id]
        );

        console.log(
            `normalizeSeedPasswords: hashed plaintext password for user #${row.id}`
        );
    }
}

const userService = new UserService(db);
const authController = new AuthController({ database: db, userService, jwtSecret: env.jwtSecret });
const resourceController = new ResourceController(new ResourceService(db));

(async () => {
    await normalizeSeedPasswords();

    new SalonApplication({
        env,
        database: db,
        routers: {
            '/api/auth': createAuthRouter(authController),
            '/api/users': userAdminRouter,
            '/api/customers': createResourceRouter('customers', resourceController),
            '/api/staff': createResourceRouter('staff', resourceController),
            '/api/staff-services': staffServices,
            '/api/services': createResourceRouter('services', resourceController),
            '/api/products': createResourceRouter('products', resourceController),
            '/api/appointments': appointments,
            '/api/sales': sales,
            '/api/inventory': inventory,
            '/api/payments': payments,
            '/api/reports': reports
        }
    }).listen();
})().catch(error => {
    console.error('Backend failed to start:', error);
    process.exit(1);
});
