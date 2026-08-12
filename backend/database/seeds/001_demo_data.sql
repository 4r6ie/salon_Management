-- Development-only seed data.
-- The single seed user's password is intentionally stored PLAINTEXT in password_hash
-- so this seed file ships NO bcrypt hashes. The backend hashes it on startup
-- (see backend/server.js -> normalizeSeedPasswords): after boot, the DB stores a real bcrypt hash.
-- Dev-only — never ship plaintext passwords in a production seed.

INSERT INTO users (id, first_name, last_name, email, password_hash, role, phone, is_active) VALUES
  (1, 'System', 'Admin', 'admin@salon.local', 'password', 'ADMIN', '09170000001', TRUE)
ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), is_active = VALUES(is_active);

INSERT INTO services (id, name, description, category, duration_minutes, price, is_active) VALUES
  (1, 'Haircut and Blow Dry', 'Consultation, haircut, wash, and blow dry.', 'Hair', 60, 650.00, TRUE),
  (2, 'Hair Color', 'Single-process professional hair color.', 'Hair', 120, 1800.00, TRUE),
  (3, 'Classic Manicure', 'Nail shaping, cuticle care, and polish.', 'Nails', 45, 450.00, TRUE),
  (4, 'Gel Manicure', 'Long-lasting gel polish service.', 'Nails', 60, 850.00, TRUE)
ON DUPLICATE KEY UPDATE id = id;

INSERT INTO products (id, sku, name, description, category, cost_price, selling_price, stock_quantity, reorder_level, is_active) VALUES
  (1, 'HAIR-SHAMPOO-250', 'Repair Shampoo 250ml', 'Professional repair shampoo.', 'Hair Care', 180.00, 350.00, 20, 5, TRUE),
  (2, 'HAIR-SERUM-50', 'Argan Hair Serum 50ml', 'Nourishing leave-in hair serum.', 'Hair Care', 250.00, 450.00, 3, 5, TRUE),
  (3, 'NAIL-OIL-15', 'Cuticle Oil 15ml', 'Moisturizing cuticle treatment.', 'Nail Care', 90.00, 180.00, 12, 4, TRUE)
ON DUPLICATE KEY UPDATE id = id;

INSERT INTO inventory_transactions (product_id, performed_by_user_id, type, quantity_change, reference_type, notes)
SELECT 1, 1, 'STOCK_IN', 20, 'SEED', 'Initial demonstration stock'
WHERE NOT EXISTS (SELECT 1 FROM inventory_transactions WHERE product_id = 1 AND reference_type = 'SEED');
INSERT INTO inventory_transactions (product_id, performed_by_user_id, type, quantity_change, reference_type, notes)
SELECT 2, 1, 'STOCK_IN', 3, 'SEED', 'Initial demonstration stock'
WHERE NOT EXISTS (SELECT 1 FROM inventory_transactions WHERE product_id = 2 AND reference_type = 'SEED');
INSERT INTO inventory_transactions (product_id, performed_by_user_id, type, quantity_change, reference_type, notes)
SELECT 3, 1, 'STOCK_IN', 12, 'SEED', 'Initial demonstration stock'
WHERE NOT EXISTS (SELECT 1 FROM inventory_transactions WHERE product_id = 3 AND reference_type = 'SEED');
