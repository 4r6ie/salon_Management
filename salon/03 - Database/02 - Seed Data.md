# Seed Data

> Source: `backend/database/seeds/001_demo_data.sql`
> **Development only.** Every seeded account password is `password` (bcrypt hash, one-way).

## Demo accounts (users)

| id | Name | Email | Role |
| -- | ---- | ----- | ---- |
| 1 | System Admin | `admin@salon.local` | ADMIN |
| 2 | Mia Santos | `mia.santos@salon.local` | STAFF |
| 3 | Ava Reyes | `ava.reyes@salon.local` | STAFF |
| 4 | Jamie Cruz | `jamie.cruz@example.com` | CUSTOMER |

The `ON DUPLICATE KEY UPDATE` refreshes password/active on re-seed but does **not** re-insert deleted users — so a re-seed on an existing DB will NOT restore missing rows. (This is why the current dev DB drifted — see [[08 - Project Status]].)

## Profiles

- **customers:** 1 → user 4 (Jamie)
- **staff:** 1 → user 2 (Mia, `STF-001`, Senior Hair Stylist), 2 → user 3 (Ava, `STF-002`, Nail Technician)

## Services

| id | Name | Category | Minutes | Price |
| -- | ---- | -------- | ------- | ----- |
| 1 | Haircut and Blow Dry | Hair | 60 | ₱650.00 |
| 2 | Hair Color | Hair | 120 | ₱1800.00 |
| 3 | Classic Manicure | Nails | 45 | ₱450.00 |
| 4 | Gel Manicure | Nails | 60 | ₱850.00 |

## staff_services (who can do what)

| staff_id | service_id |
| -------- | ---------- |
| 1 (Mia) | 1 (Haircut), 2 (Hair Color) |
| 2 (Ava) | 3 (Classic Manicure), 4 (Gel Manicure) |

> 💡 **Important:** this is the ONLY pairings in the system. Booking Mia for Gel Manicure will correctly fail. The mobile `SelectStaff` screen does NOT filter by this (see [[08 - Project Status]]).

## Products

| id | SKU | Name | Cost | Sell | Stock | Reorder |
| -- | --- | ---- | ---- | ---- | ----- | ------- |
| 1 | HAIR-SHAMPOO-250 | Repair Shampoo 250ml | 180 | 350 | 20 | 5 |
| 2 | HAIR-SERUM-50 | Argan Hair Serum 50ml | 250 | 450 | 3 | 5 |
| 3 | NAIL-OIL-15 | Cuticle Oil 15ml | 90 | 180 | 12 | 4 |

> Product 2 (Serum) has stock 3 ≤ reorder 5 → **this is what makes the dashboard "low stock" counter = 1**.

## Inventory history

One `STOCK_IN` row per product with `reference_type = 'SEED'` (guarded by `WHERE NOT EXISTS` so re-seeding doesn't duplicate).

## How seeding works

- **Docker:** applied only on the first creation of the `mysql_data` volume (files mounted to `/docker-entrypoint-initdb.d/`). Re-run manually with:
  ```powershell
  docker compose exec backend npm run seed
  ```
- **Laragon / local:** `npm run seed` from `backend/`.
- Migrations always run before seeds (file numbering `001_...`).

## Continue reading

- [[01 - Database Schema]]
- [[07 - Deployment]]
