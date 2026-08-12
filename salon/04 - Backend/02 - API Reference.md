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

---

## 📇 Customers — `/api/customers` *(ADMIN/STAFF)*
| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/` | list (joins users) |
| GET | `/:id` | one |
| POST | `/` | ❌ **blocked** (400) — no user-management endpoint yet |
| PATCH | `/:id` | update only `date_of_birth, gender, address, notes` |
| DELETE | `/:id` | delete customer row |

---

## 👥 Staff — `/api/staff`
| Method | Path | Access | Notes |
| ------ | ---- | ------ | ----- |
| GET | `/` | **public** | list (joins users; returns `is_bookable`, `job_title`, etc.) |
| GET | `/:id` | public | |
| POST | `/` | ADMIN | ❌ blocked (400) — no user-management endpoint yet |
| PATCH | `/:id` | ADMIN | update `employee_code, job_title, bio, hire_date, commission_rate, is_bookable` |
| DELETE | `/:id` | ADMIN | |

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
  "staffId": 1,
  "serviceId": 1,
  "startsAt": "2025-08-15T09:00:00.000Z",   // ISO datetime, offset allowed
  "customerNotes": "optional"
}
// response 201
{ "id": 1, "appointmentNumber": "APT-<ts>-<rand>" }
```
- Transactional: service lookup → staff capability check → **overlap check** (`FOR UPDATE`) → insert.
- `quoted_price` = service price snapshot. Status = PENDING.
- 422 if staff can't do service; **409** if time taken.
- **Time format:** send local salon time — `"2026-08-15T09:00:00"` (no `Z`, no offset). ISO strings with `Z`/`+08:00` are also accepted and converted to Manila local. Times are stored as `YYYY-MM-DD HH:MM:SS` in `Asia/Manila`.

### PATCH `/:id/status` — update status
```jsonc
// request
{ "status": "CANCELLED", "cancellationReason": "optional" }
// statuses: PENDING CONFIRMED IN_PROGRESS COMPLETED CANCELLED NO_SHOW
```
- **CUSTOMER:** own rows only, **and status must be `CANCELLED`** (else 403).
- **ADMIN/STAFF:** any status, any appointment.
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
- 422 on: unavailable item, insufficient stock, item discount > item price, discount > subtotal.
- ❌ No `GET /:id`, no void/refund endpoint, no sale item detail — see [[08 - Project Status]].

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
- Read-only. Payments are auto-created with each sale. No create/update/refund endpoints.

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
