# API Reference

> Base URL: local dev `http://localhost:5000/api` · Docker: `http://localhost/api` (Nginx proxy) · Mobile: `http://<LAN-IP>:5000/api`
> Auth: `Authorization: Bearer <JWT>` (except public endpoints).
> Errors: zod → `422`; duplicate → `409`; `{status, expose:true}` → that status; else `500`.

---

## 🔑 Auth — `/api/auth`

### POST `/auth/register` — create customer account *(public)*
```jsonc
// request
{ "firstName": "Jo", "lastName": "Doe", "email": "jo@x.com", "password": "12345678", "phone": "09xx" }
// response 201
{ "token": "<jwt>", "user": { "id": 5, "first_name": "Jo", "...": "", "role": "CUSTOMER" } }
```
- Creates a `users` row (role CUSTOMER) + a `customers` row **in one transaction**.
- `password` min 8 chars.

### POST `/auth/login` — login *(public)*
```jsonc
// request
{ "email": "admin@salon.local", "password": "password" }
// response 200
{ "token": "<jwt>", "user": { ... } }
```
- Checks `is_active = TRUE`, compares bcrypt, updates `last_login_at`.
- 401 if invalid. JWT valid **7 days**.

### POST `/auth/logout` — stateless (no-op, returns 204)
Token is simply discarded client-side.

### GET `/auth/me` — current profile *(auth)*
### PATCH `/auth/me` — update profile *(auth)*
```jsonc
// request (all optional)
{ "firstName": "Jo", "lastName": "Doe", "phone": null, "avatarUrl": null }
// response 200 → full profile
```
⚠️ `avatarUrl` uses `z.string().url()` — must be a valid URL or null.

### POST `/auth/change-password` — change own password *(auth)*
```jsonc
// request
{ "currentPassword": "old-pass", "newPassword": "new-pass-8-min" }
// response 200 → { "message": "Password updated" }
```
- Verifies the current password with bcrypt; wrong password → 401.
- `newPassword` must be ≥ 8 chars (else 422). Does **not** invalidate existing tokens.

### POST `/auth/forgot-password` — request a reset code *(public)*
```jsonc
// request
{ "email": "jo@x.com" }
// response 200 (user found — dev only; code is returned so the app can complete the flow)
{ "message": "If that email address is registered, a reset code has been sent.", "code": "482913", "expiresInMinutes": 15 }
// response 200 (no such account — identical message, no `code`)
{ "message": "If that email address is registered, a reset code has been sent." }
```
- Issues a 6-digit code (SHA-256 hashed) stored in `password_resets`, valid **15 minutes**.
- Rate-limited via `authLimiter`. Same message whether or not the account exists (no enumeration).
- ⚠️ No SMTP service yet: the code is returned in the payload for development. When email delivery is added (Phase 4), omit `code` and send it out of band.

### POST `/auth/reset-password` — redeem a reset code *(public)*
```jsonc
// request
{ "email": "jo@x.com", "code": "482913", "newPassword": "new-pass-8-min" }
// response 200 → { "message": "Password updated. You can now sign in." }
```
- Validates the code: must match, be unused, and unexpired → else 400.
- Updates the password hash and marks the code used **in one transaction**. `newPassword` ≥ 8 chars (else 422).

---

## 👤 Users — `/api/users` *(ADMIN only)*

### GET `/` — list all users
- Joins profile rows: response includes `customer_id` and `staff_id` (null when the user has no such profile).
- Ordered newest first. Role filter done client-side.

### POST `/` — create user (staff / customer / admin)
```jsonc
// request — role STAFF
{ "firstName": "Mia", "lastName": "Santos", "email": "mia2@salon.local", "password": "12345678",
  "role": "STAFF", "phone": "09xx", "employeeCode": "STF-003", "jobTitle": "Stylist", "isBookable": true }
// request — role CUSTOMER
{ "firstName": "Jo", "lastName": "Doe", "email": "jo@salon.local", "password": "12345678",
  "role": "CUSTOMER", "dateOfBirth": "1995-01-01", "gender": "FEMALE", "address": "QC" }
// response 201 → the created user row (id, first_name, ...)
```
- Transactionally inserts `users` + the matching `staff` / `customers` profile row (roles: CUSTOMER, STAFF, or MANAGER — MANAGER gets a `staff` row like STAFF).
- `employeeCode` defaults to `STF-<userId>`; `jobTitle` defaults to `Staff`; `isBookable` defaults true.
- Duplicate email → 409. Weak password → 422. `role` optional (defaults CUSTOMER).

### PATCH `/:id` — update user
```jsonc
{ "firstName": "Mia", "lastName": "Cruz", "email": "...", "phone": "...", "isActive": false, "role": "CUSTOMER" }
// response 200 → updated user row
```
- `isActive: false` deactivates → that user can no longer log in (login checks `is_active`).
- Changing `role` to STAFF/CUSTOMER auto-creates the missing profile row if none exists.
- No password change here (use `POST /auth/change-password` for self; admin password reset is future work).

---

## 📇 Customers — `/api/customers` *(ADMIN/STAFF)*
| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/` | list (joins users) |
| GET | `/:id` | one |
| POST | `/` | ❌ **blocked** (400) — **create via `POST /api/users`** with `role: "CUSTOMER"` |
| PATCH | `/:id` | update only `date_of_birth, gender, address, notes` |
| DELETE | `/:id` | delete customer row |

---

## 👥 Staff — `/api/staff`
| Method | Path | Access | Notes |
| ------ | ---- | ------ | ----- |
| GET | `/` | **public** | list (joins users; returns `is_bookable`, `job_title`, etc.) |
| GET | `/:id` | public | |
| POST | `/` | ADMIN | ❌ blocked (400) — **create via `POST /api/users`** with `role: "STAFF"` |
| PATCH | `/:id` | ADMIN | update `employee_code, job_title, bio, hire_date, commission_rate, is_bookable` |
| DELETE | `/:id` | ADMIN | |

---

## 🧩 Staff services — `/api/staff-services`

### GET `/capable?serviceId=1` *(any authenticated role)*
- Returns **staff who can perform the service** (`staff_services` join, `is_bookable = TRUE`).
- Used by the booking UI to filter staff by the chosen service.
```jsonc
// response
[{ "id": 1, "first_name": "Mia", "last_name": "Santos", "email": "...", "job_title": "Senior Hair Stylist", "employee_code": "STF-001" }]
```

### GET `/:staffId/services` *(ADMIN)* — list services assigned to staff
### POST `/:staffId/services` *(ADMIN)* — assign services
```jsonc
{ "serviceIds": [1, 2] }
// response 200 → updated list of assigned services
```
- 404 if staff missing; 422 if any service id doesn't exist. Idempotent (`INSERT IGNORE`).

### DELETE `/:staffId/services/:serviceId` *(ADMIN)* — remove one assignment
- 404 if that service wasn't assigned. 409 not possible (FKs on `appointments` block removing an in-use pairing via the DB).

---

## ✂️ Services — `/api/services`
| Method | Path | Access | Notes |
| ------ | ---- | ------ | ----- |
| GET | `/` | **public** | active + inactive all returned |
| GET | `/:id` | public | |
| POST | `/` | ADMIN | create (`name, description, category, duration_minutes, price, is_active`) |
| PATCH | `/:id` | ADMIN | partial update |
| DELETE | `/:id` | ADMIN | ❌ likely fails — FKs restrict (appointments, staff_services) |

---

## 🧴 Products — `/api/products` *(ADMIN/STAFF)*
| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/` | list |
| GET | `/:id` | |
| POST | `/` | ADMIN — `sku, name, description, category, cost_price, selling_price, stock_quantity, reorder_level, is_active` |
| PATCH | `/:id` | ADMIN |
| DELETE | `/:id` | ADMIN |

---

## 📅 Appointments — `/api/appointments` *(any authenticated role)*

### GET `/` — list (role-scoped)
- CUSTOMER → only own appointments.
- ADMIN/STAFF → all.
- Response rows include `customer_name`, `staff_name`, `service_name`.

### GET `/availability?staffId=&serviceId=&date=YYYY-MM-DD`
- Checks service exists+active, staff is bookable AND can perform service (via `staff_services`).
- Returns busy appointments for that staff/date (excludes CANCELLED, NO_SHOW).
- Generates slots **09:00–18:00, 30-min steps**, filtered so the service fits before 18:00.
```jsonc
// response
{ "durationMinutes": 60, "slots": ["09:00", "09:30", "..."] }
```
⚠️ Hardcoded hours; no closed days; no business-hours config. See [[08 - Project Status]] timezone bug.

### POST `/` — create appointment
```jsonc
// request
{
  "customerId": 1,            // optional; ignored for CUSTOMER (uses their own)
                              // ⚠️ accepts EITHER a customers.id OR a users.id
  "staffId": 1,
  "serviceId": 1,
  "startsAt": "2025-08-15T09:00:00",   // local salon time (no Z) — see note below
  "customerNotes": "optional"
}
// response 201
{ "id": 1, "appointmentNumber": "APT-<ts>-<rand>" }
```
- Transactional: service lookup → staff capability check → **overlap check** (`FOR UPDATE`) → insert.
- `quoted_price` = service price snapshot. Status = PENDING.
- 422 if staff can't do service / **customer not found**; **409** if time taken.
- **Business rules (Phase 1):** start time must be in the future, and the whole service must fit within **09:00–18:00** (else 422).
- **Time format:** send local salon time — `"2026-08-15T09:00:00"` (no `Z`, no offset). ISO strings with `Z`/`+08:00` are also accepted and converted to Manila local. Times are stored as `YYYY-MM-DD HH:MM:SS` in `Asia/Manila`.

### GET `/:id` — single appointment (role-scoped)
- CUSTOMER → own appointment only (else 404). Response includes `customer_name`, `staff_name`, `service_name`.
- 404 if missing.

### PATCH `/:id/reschedule` — move an appointment
```jsonc
{ "startsAt": "2026-08-16T14:00:00" }   // same format rules as create
```
- Allowed only for **PENDING / CONFIRMED** appointments (else 422).
- CUSTOMER → own appointment only (else 403). ADMIN/STAFF → any.
- Re-checks business hours, past-dates, and staff overlap (excluding the appointment itself).
- 409 on conflict; 422 on past/after-hours; 404 if not found.

### PATCH `/:id/status` — update status
```jsonc
// request
{ "status": "CANCELLED", "cancellationReason": "optional" }
// statuses: PENDING CONFIRMED IN_PROGRESS COMPLETED CANCELLED NO_SHOW
```
- **CUSTOMER:** own rows only, **status must be `CANCELLED`** (else 403), and only when the appointment is PENDING/CONFIRMED/IN_PROGRESS (else 422).
- **ADMIN/STAFF:** valid transitions only (Phase 1), else 422:
  - `PENDING → CONFIRMED | CANCELLED`
  - `CONFIRMED → IN_PROGRESS | CANCELLED | NO_SHOW`
  - `IN_PROGRESS → COMPLETED | CANCELLED`
  - `COMPLETED / CANCELLED / NO_SHOW → (terminal)`
- Sets `cancelled_at = NOW()` when status = CANCELLED.
- 404 if not found (or not yours); 403 if role/status not allowed.

---

## 💰 Sales — `/api/sales` *(ADMIN/STAFF)*

### GET `/` — list
### POST `/` — create sale (transactional)
```jsonc
// request
{
  "customerId": null, "appointmentId": null, "staffId": null,
  "discountAmount": 0,
  "paymentMethod": "CASH",   // CASH | GCASH | CARD | OTHER
  "items": [
    { "itemType": "SERVICE", "id": 1, "quantity": 1, "discountAmount": 0 },
    { "itemType": "PRODUCT", "id": 1, "quantity": 2, "discountAmount": 50 }
  ]
}
// response 201
{ "id": 5, "saleNumber": "SAL-<ts>-<rand>", "totalAmount": 1450.00 }
```
- One transaction: lock & validate each item (`FOR UPDATE`), check product stock, insert sale + sale_items, decrement stock, insert `inventory_transactions` (type SALE), insert payment (PAID).
- `customerId` accepts **either a customers.id or a users.id** (Phase 1). Omit for walk-in.
- 422 on: unavailable item, insufficient stock, item discount > item price, discount > subtotal, customer not found.

### GET `/:id` — full sale detail
- Returns the sale (with `created_by`, `customer_name`, `staff_name`) **plus `items[]`** (line items) **and `payments[]`**.
- 404 if missing.

### POST `/:id/void` — void a sale (transactional)
- Only allowed when status = `COMPLETED` (else 422).
- Restores product stock (`+quantity`) and logs `inventory_transactions` type `RETURN` (reference = sale).
- Sets sale status `VOIDED` and voids all its payments.
- 404 if sale missing.

### POST `/:id/refund` — refund a sale (transactional)
- Only allowed when status = `COMPLETED` (else 422).
- Sets sale status `REFUNDED` and marks payments `REFUNDED`. **No stock change** (goods/services already delivered).

---

## 📦 Inventory — `/api/inventory` *(ADMIN/STAFF)*

### GET `/` — full transaction history (joins product name)
### POST `/adjust` — stock adjustment (transactional)
```jsonc
// request
{ "productId": 1, "quantityChange": 5, "type": "STOCK_IN", "notes": "new batch" }
// types: STOCK_IN | STOCK_OUT | ADJUSTMENT | RETURN
```
- Locks product row, rejects if `stock + change < 0`, updates stock, inserts history row.

---

## 💳 Payments — `/api/payments` *(ADMIN/STAFF)*

### GET `/` — list (joins `sale_number`)

### POST `/` — record a payment
```jsonc
{ "saleId": 1, "paymentMethod": "CASH", "amount": 500, "referenceNumber": "optional" }
// response 201 → { "id": 1 }
```
- Sale must exist (404). New payment is created as `PAID` immediately.

### PATCH `/:id` — update a payment
```jsonc
{ "status": "PAID", "referenceNumber": "optional" }
// statuses: PENDING | PAID | FAILED | REFUNDED | VOIDED
```
- Sets `paid_at = NOW()` the first time a payment becomes `PAID`.
- 404 if payment missing.

---

## 📊 Reports — `/api/reports`

### GET `/dashboard` *(ADMIN/STAFF)*
```jsonc
// response
{
  "stats": { "totalCustomers": 1, "todayAppointments": 0, "completedAppointments": 0,
             "todaySales": 0, "monthlySales": 0, "lowStockProducts": 1 },
  "dailySales": [ { "label": "2025-08-06", "value": 0 } ],       // last 7 days
  "popularServices": [ { "label": "Haircut...", "value": 3 } ],   // top 5 by quantity
  "appointmentStatus": [ { "label": "PENDING", "value": 2 } ],
  "staffPerformance": [ { "label": "Mia Santos", "value": 4 } ]  // completed count
}
```
> ✅ **FIXED (Phase 0):** previously returned HTTP 500 due to escaped column names. Now returns 200 with correct data.

---

## 🩺 Health

### GET `/health` — `{ "status": "ok" }` (no auth)

---

## Status code cheat sheet

| Code | Meaning |
| ---- | ------- |
| 200 / 201 | OK / created |
| 204 | Deleted / logout |
| 401 | No/invalid/expired token |
| 403 | Role not allowed |
| 404 | Not found / staff or service unavailable |
| 409 | Duplicate (email/sku) or appointment time taken |
| 422 | Validation failed / blocked create / business rule violation |
| 500 | Internal (details only in logs) |
