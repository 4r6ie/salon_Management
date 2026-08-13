import crypto from 'node:crypto';

import bcrypt from 'bcrypt';

import db from '../config/db.js';
import env from '../config/env.js';

const BCRYPT_ROUNDS = 12;

/**
 * Bootstrap admin: created only if no ADMIN exists yet.
 * The password comes from env.ADMIN_PASSWORD; if unset, a strong
 * random password is generated and printed once to the server log.
 */
export async function ensureBootstrapAdmin() {
    const [[existing]] = await db.query(
        "SELECT id FROM users WHERE role='ADMIN' LIMIT 1"
    );

    if (existing) return { created: false };

    let password = env.admin.password;

    if (!password) {
        password = crypto.randomBytes(16).toString('hex');
        console.log(
            `[seeder] ADMIN_PASSWORD not set — generated a random one for ` +
                `"${env.admin.email}": ${password}\n` +
                `Save it now; it will not be shown again.`
        );
    }

    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    await db.query(
        `INSERT INTO users
            (first_name, last_name, email, password_hash, role, phone, is_active)
         VALUES (?, ?, ?, ?, 'ADMIN', ?, TRUE)`,
        ['System', 'Admin', env.admin.email, hash, '']
    );

    console.log(
        `[seeder] bootstrap admin created: ${env.admin.email}`
    );

    return { created: true };
}

/**
 * Demo data for local development. Gated by SEED_DEMO_DATA=true (dev only).
 * All passwords are hashed at insert time (bcrypt) — the repo never ships a
 * plaintext or pre-computed password. Uses INSERT ... ON DUPLICATE KEY UPDATE
 * so repeated runs don't duplicate rows.
 */
export async function seedDemoData() {
    const hash = await bcrypt.hash('password', BCRYPT_ROUNDS);

    await db.query(
        `INSERT INTO users (id, first_name, last_name, email, password_hash, role, phone, is_active)
         VALUES
           (1, 'System', 'Admin', 'admin@salon.local', ?, 'ADMIN', '09170000001', TRUE),
           (2, 'Maria', 'Santos', 'staff@salon.local', ?, 'STAFF', '09170000002', TRUE),
           (3, 'Juan', 'Dela Cruz', 'manager@salon.local', ?, 'MANAGER', '09170000003', TRUE),
           (4, 'Ana', 'Reyes', 'customer@salon.local', ?, 'CUSTOMER', '09170000004', TRUE)
         ON DUPLICATE KEY UPDATE is_active = VALUES(is_active)`,
        [hash, hash, hash, hash]
    );

    await db.query(
        `INSERT INTO staff (id, user_id, employee_code, job_title, bio, hire_date, commission_rate, is_bookable)
         VALUES
           (1, 2, 'STF-2', 'Senior Stylist', 'Hair and nails specialist.', '2025-01-15', 20.00, TRUE),
           (2, 3, 'MGR-3', 'Salon Manager', 'Oversees day-to-day operations.', '2025-02-01', 10.00, FALSE)
         ON DUPLICATE KEY UPDATE id = id`
    );

    await db.query(
        `INSERT INTO customers (id, user_id, date_of_birth, gender, address)
         VALUES (1, 4, '1998-05-20', 'FEMALE', 'Quezon City')
         ON DUPLICATE KEY UPDATE id = id`
    );

    await db.query(
        `INSERT INTO services (id, name, description, category, duration_minutes, price, is_active)
         VALUES
           (1, 'Haircut and Blow Dry', 'Consultation, haircut, wash, and blow dry.', 'Hair', 60, 650.00, TRUE),
           (2, 'Hair Color', 'Single-process professional hair color.', 'Hair', 120, 1800.00, TRUE),
           (3, 'Classic Manicure', 'Nail shaping, cuticle care, and polish.', 'Nails', 45, 450.00, TRUE),
           (4, 'Gel Manicure', 'Long-lasting gel polish service.', 'Nails', 60, 850.00, TRUE)
         ON DUPLICATE KEY UPDATE id = id`
    );

    await db.query(
        `INSERT INTO staff_services (staff_id, service_id)
         VALUES (1, 1), (1, 2), (1, 3), (1, 4)
         ON DUPLICATE KEY UPDATE staff_id = staff_id`
    );

    await db.query(
        `INSERT INTO products (id, sku, name, description, category, cost_price, selling_price, stock_quantity, reorder_level, is_active)
         VALUES
           (1, 'HAIR-SHAMPOO-250', 'Repair Shampoo 250ml', 'Professional repair shampoo.', 'Hair Care', 180.00, 350.00, 20, 5, TRUE),
           (2, 'HAIR-SERUM-50', 'Argan Hair Serum 50ml', 'Nourishing leave-in hair serum.', 'Hair Care', 250.00, 450.00, 3, 5, TRUE),
           (3, 'NAIL-OIL-15', 'Cuticle Oil 15ml', 'Moisturizing cuticle treatment.', 'Nail Care', 90.00, 180.00, 12, 4, TRUE)
         ON DUPLICATE KEY UPDATE id = id`
    );

    await db.query(
        `INSERT INTO inventory_transactions (product_id, performed_by_user_id, type, quantity_change, reference_type, notes)
         SELECT 1, 1, 'STOCK_IN', 20, 'SEED', 'Initial demonstration stock'
         WHERE NOT EXISTS (SELECT 1 FROM inventory_transactions WHERE product_id = 1 AND reference_type = 'SEED')`
    );
    await db.query(
        `INSERT INTO inventory_transactions (product_id, performed_by_user_id, type, quantity_change, reference_type, notes)
         SELECT 2, 1, 'STOCK_IN', 3, 'SEED', 'Initial demonstration stock'
         WHERE NOT EXISTS (SELECT 1 FROM inventory_transactions WHERE product_id = 2 AND reference_type = 'SEED')`
    );
    await db.query(
        `INSERT INTO inventory_transactions (product_id, performed_by_user_id, type, quantity_change, reference_type, notes)
         SELECT 3, 1, 'STOCK_IN', 12, 'SEED', 'Initial demonstration stock'
         WHERE NOT EXISTS (SELECT 1 FROM inventory_transactions WHERE product_id = 3 AND reference_type = 'SEED')`
    );

    console.log('[seeder] demo data ready (SEED_DEMO_DATA=true)');
}

export async function seed() {
    await ensureBootstrapAdmin();

    if (env.seedDemoData) {
        await seedDemoData();
    }
}
