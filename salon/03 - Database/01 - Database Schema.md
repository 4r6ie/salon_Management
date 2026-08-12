# Database Schema

> Source of truth: `backend/database/migrations/001_initial_schema.sql` + `002_phase3.sql` + `003_password_reset.sql`
> Engine: **MySQL 8.4**, InnoDB, `utf8mb4_unicode_ci`.

## Entity relationship overview

```mermaid
erDiagram
    USERS ||--o| CUSTOMERS : "1:1"
    USERS ||--o| STAFF : "1:1"
    STAFF ||--o{ STAFF_SERVICES : ""
    SERVICES ||--o{ STAFF_SERVICES : ""
    CUSTOMERS ||--o{ APPOINTMENTS : ""
    STAFF ||--o{ APPOINTMENTS : ""
    SERVICES ||--o{ APPOINTMENTS : ""
    APPOINTMENTS ||--o| SALES : "optional 1:1"
    SALES ||--o{ SALE_ITEMS : ""
    SERVICES ||--o{ SALE_ITEMS : ""
    PRODUCTS ||--o{ SALE_ITEMS : ""
    SALES ||--o{ PAYMENTS : ""
    PRODUCTS ||--o{ INVENTORY_TRANSACTIONS : ""
```

## Users & profiles

### `users`
Authentication + roles. `customers` and `staff` extend it **1:1**.

| Column | Type | Notes |
| ------ | ---- | ----- |
| id | BIGINT UNSIGNED PK | auto |
| first_name / last_name | VARCHAR(100) | required |
| email | VARCHAR(255) UNIQUE | stored lowercase by controllers |
| password_hash | VARCHAR(255) | bcrypt (cost 12) |
| role | ENUM('ADMIN','STAFF','CUSTOMER') | default CUSTOMER |
| phone | VARCHAR(30) | nullable |
| avatar_url | VARCHAR(500) | nullable |
| is_active | BOOLEAN | default TRUE (login checks this) |
| last_login_at | DATETIME | updated on login |
| created_at / updated_at | TIMESTAMP | auto |

### `customers`
| Column | Notes |
| ------ | ----- |
| id, user_id (UNIQUE FK→users, ON DELETE RESTRICT) | |
| date_of_birth DATE, gender ENUM, address VARCHAR(500), notes TEXT | all nullable |

### `staff`
| Column | Notes |
| ------ | ----- |
| id, user_id (UNIQUE FK→users), employee_code (UNIQUE) | |
| job_title VARCHAR(100), bio TEXT, hire_date DATE | |
| commission_rate DECIMAL(5,2) default 0 | |
| is_bookable BOOLEAN default TRUE | controls whether staff can be booked |

## Catalog

### `services`
| Column | Notes |
| ------ | ----- |
| name VARCHAR(150) UNIQUE | |
| category VARCHAR(100) | e.g. Hair, Nails |
| duration_minutes SMALLINT | CHECK 5..1440 |
| price DECIMAL(12,2) | CHECK >= 0 |
| is_active BOOLEAN | booking checks `is_active = TRUE` |

### `staff_services` (junction)
Which staff member may perform which service. **Both columns = composite PK.**
An appointment's `(staff_id, service_id)` must exist here — enforced by FK on appointments.

### `products`
| Column | Notes |
| ------ | ----- |
| sku VARCHAR(80) UNIQUE | |
| name, category | |
| cost_price / selling_price DECIMAL(12,2) | CHECK >= 0 |
| stock_quantity INT | CHECK >= 0 |
| reorder_level INT | low-stock threshold (dashboard counts `stock <= reorder_level`) |
| is_active BOOLEAN | sales only use active products |

## Appointments

### `appointments`
| Column | Notes |
| ------ | ----- |
| appointment_number VARCHAR(40) UNIQUE | generated `APT-<timestamp>-<rand>` |
| customer_id, staff_id, service_id | all FKs RESTRICT on delete |
| starts_at / ends_at DATETIME | CHECK ends_at > starts_at |
| status ENUM(PENDING, CONFIRMED, IN_PROGRESS, COMPLETED, CANCELLED, NO_SHOW) | default PENDING |
| quoted_price DECIMAL(12,2) | snapshot of service price at booking time |
| customer_notes TEXT, cancellation_reason VARCHAR(500), cancelled_at DATETIME | |

**Composite FK:** `(staff_id, service_id)` → `staff_services(staff_id, service_id)` guarantees the booked staff can perform the booked service.
**Indexes:** `(customer_id, starts_at)`, `(staff_id, starts_at, ends_at, status)`, `(status, starts_at)`.

> 🧠 MySQL cannot enforce time-range non-overlap with indexes alone — the app checks overlaps inside a transaction (see [[02 - How a Request Flows]]).

## Sales & payments

### `sales`
| Column | Notes |
| ------ | ----- |
| sale_number UNIQUE | `SAL-<timestamp>-<rand>` |
| customer_id / appointment_id / staff_id | nullable FKs, SET NULL on delete |
| appointment_id UNIQUE | one sale per appointment max |
| created_by_user_id FK | who processed the sale (NOT NULL) |
| subtotal / discount_amount / total_amount | CHECK discount <= subtotal, all >= 0 |
| status ENUM(DRAFT, COMPLETED, VOIDED, REFUNDED) | default COMPLETED |
| completed_at DATETIME | set at creation |

### `sale_items`
| Column | Notes |
| ------ | ----- |
| sale_id FK (CASCADE delete) | |
| item_type ENUM(SERVICE, PRODUCT) | |
| service_id / product_id | CHECK: exactly one set depending on type |
| description VARCHAR(255) | name snapshot at time of sale |
| quantity DECIMAL(10,2), unit_price, discount_amount, line_total | CHECK quantity > 0 |

### `payments`
| Column | Notes |
| ------ | ----- |
| sale_id FK (CASCADE) | one sale can have several payments |
| payment_method ENUM(CASH, GCASH, CARD, OTHER) | |
| amount DECIMAL(12,2) | CHECK > 0 |
| status ENUM(PENDING, PAID, FAILED, REFUNDED, VOIDED) | default PENDING |
| reference_number VARCHAR(100), paid_at DATETIME | |

## Inventory

### `inventory_transactions` (append-only ledger)
| Column | Notes |
| ------ | ----- |
| product_id FK | |
| performed_by_user_id FK | nullable, SET NULL on delete |
| type ENUM(STOCK_IN, STOCK_OUT, SALE, ADJUSTMENT, RETURN) | |
| quantity_change INT | CHECK <> 0 (negative = out) |
| reference_type / reference_id | links to e.g. 'SALE' + sale.id |
| notes VARCHAR(500) | |

**Invariant:** every product stock change should also insert one history row **in the same transaction**.

## Settings & system tables (migrations 002–003)

### `settings` (key-value, JSON values)
- `business_hours` → `{ open, close, slotMinutes, closedWeekdays }`
- `closed_dates` → JSON array of holiday dates

### `staff_leaves`
| Column | Notes |
| ------ | ----- |
| staff_id FK | CASCADE on delete |
| start_date / end_date DATE | CHECK end >= start |
| reason VARCHAR(500) | nullable |
| created_by_user_id FK | nullable, SET NULL on delete |

### `notifications`
| Column | Notes |
| ------ | ----- |
| user_id FK | CASCADE on delete |
| title / body | VARCHAR(200) / VARCHAR(1000) |
| read_at DATETIME | null = unread |

### `audit_log`
| Column | Notes |
| ------ | ----- |
| user_id FK | nullable, SET NULL on delete (actor) |
| action / entity_type / entity_id / details | VARCHAR |

### `password_resets` (one-time reset codes)
| Column | Notes |
| ------ | ----- |
| email VARCHAR(255) | case-lowered by controller |
| token_hash CHAR(64) | SHA-256 of the 6-digit code |
| expires_at DATETIME | 15 minutes from issue |
| used_at DATETIME | null = unused; consumed on reset |

## Constraints & conventions summary

- All FKs: `ON UPDATE CASCADE`, delete behavior varies (RESTRICT for protected, SET NULL for soft-linked, CASCADE for owned children).
- Money columns: `DECIMAL(12,2)`.
- Timestamps: `created_at` default `CURRENT_TIMESTAMP`, `updated_at` `ON UPDATE CURRENT_TIMESTAMP`.
- Checks used for: duration range, non-negative money/stock, item-type reference pairing, payment amount > 0.

## Continue reading

- [[02 - Seed Data]]
- [[10 - Troubleshooting]]
