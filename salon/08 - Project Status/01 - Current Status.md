# Current Status

> Snapshot: 2026-08-12 — verified against the running Docker stack.
> **UPDATE (2026-08-12): Phase 0 (bugs), Phase 1 (admin workflows), Phase 2 (mobile) complete & verified. See below.**

**Verdict:** solid foundation (good schema, transactional business logic, working booking flow) but **not production-ready**. Phases 0–2 done; remaining work is Phase 3–4 in [[02 - Roadmap]].

---

## ✅ Working (verified)

- Login/register/JWT (`POST /auth/login` works for all roles).
- Services & staff public catalog.
- **Reports dashboard returns 200** with real KPI data (Bug 1 fixed).
- **Appointment times stored in Manila timezone** (Bug 2 fixed).
- **Customer booking/cancel flow works** (fresh seed data).
- **Customer cannot set arbitrary statuses** (Bug 4 fixed).
- Docker stack healthy (mysql, phpmyadmin, backend, nginx all up).

## ✅ Phase 0 — completed & verified

| Bug | Fix | Verified |
| --- | --- | -------- |
| 1 — reports SQL escape errors | Removed `\` before every `_` in `backend/routes/reports.js` (rewrote queries cleanly) | `GET /api/reports/dashboard` → 200 with correct stats |
| 2 — appointment timezone | `TZ: Asia/Manila` on mysql + backend in `docker-compose.yml`; mobile sends local time (no `Z`); controller stores `toLocalDateTime()` strings | `starts_at` stored as `2026-08-13 10:00:00` for a 10:00 booking; availability excludes booked slot |
| 3 — customer endpoint crash | `list()` returns `[]`, `create()` returns 403, `updateStatus()` returns 403 when a CUSTOMER has no `customers` row | clean 403 instead of 500 |
| 4 — customer can set any status | `updateStatus()` blocks non-`CANCELLED` statuses for CUSTOMER | COMPLETED → 403; CANCELLED → 200 |
| **New:** migration failed on MySQL 8.4 | `sale_items` CHECK `chk_sale_items_type_reference` referenced columns used in FK referential actions (error 3823). Removed explicit `ON DELETE RESTRICT ON UPDATE CASCADE` from `fk_sale_items_service` / `fk_sale_items_product` | migration `001_initial_schema.sql` applies cleanly; all 11 tables present |

> 🔎 **Also discovered:** the pre-existing dev DB had drifted (missing `sale_items`/`payments` tables + user/customer mapping mismatch). The volume was reset and reseeded — the DB now matches `001_demo_data.sql` exactly.

## ✅ Phase 2 — mobile completeness (completed & verified)

- **Backend addition:** `POST /auth/change-password` — verifies current password (bcrypt, wrong → 401), validates new ≥ 8 chars, hashes & saves. Verified end-to-end incl. wrong-password 401 and reverted the test password.
- **New `DatePicker` component** (`mobile/components/DatePicker.js`): next 30 days grid, past days and **Sundays** disabled, gold selected state.
- **`SelectStaff`** now uses `GET /staff-services/capable?serviceId=` (only staff who perform the chosen service) with a friendly empty/error message.
- **`SelectDate`** uses the DatePicker (defaults to the first available day).
- **`AppointmentDetails`** (real screen, `GET /appointments/:id`): service, staff, formatted time, price, notes, ref, status color; **Cancel** (PENDING/CONFIRMED/IN_PROGRESS) + **Reschedule** (PENDING/CONFIRMED) actions.
- **`Reschedule`** screen: DatePicker + live time slots for the appointment's own staff/service, confirm → `PATCH /appointments/:id/reschedule`.
- **My Appointments** refreshed via `useFocusEffect`; cards navigate to Details; quick **Cancel** button on PENDING/CONFIRMED/IN_PROGRESS.
- **Edit Profile** (PATCH `/auth/me`: name/phone, updates `AuthContext`) and **Change Password** (`POST /auth/change-password`).
- `Button`/`Card` gained `disabled`/`style` props.

> Verification: Android bundle exports cleanly (733 modules). Full customer flow exercised against the live backend: capable-staff filter → availability slots → create appointment → GET details → reschedule → cancel — all passed.

---

## ✅ Phase 1 — core admin workflows (completed & verified)

Backend (all new, 43/43 endpoint tests pass):
- **User management** — `GET/POST/PATCH /api/users` (ADMIN): create staff/customers + profile in a transaction, list, deactivate (`isActive:false` blocks login), role change auto-creates profile.
- **staff_services** — `GET /api/staff-services/capable?serviceId=` (any auth), `GET/POST/DELETE /api/staff-services/:staffId/services` (ADMIN).
- **Appointments** — `GET /:id` (role-scoped), `PATCH /:id/reschedule` (PENDING/CONFIRMED only, re-checks overlap/hours), status **transition rules** (PENDING→CONFIRMED|CANCELLED, CONFIRMED→IN_PROGRESS|CANCELLED|NO_SHOW, IN_PROGRESS→COMPLETED|CANCELLED, terminal otherwise), booking blocked in the **past** & outside **09:00–18:00**.
- **Sales** — `GET /:id` (items + payments), `POST /:id/void` (restores stock + RETURN txn), `POST /:id/refund` (no stock change).
- **Payments** — `POST /` (record), `PATCH /:id` (status + `paid_at`).
- **`customerId` fix** — appointment & sale create accept a **users.id or customers.id** (resolved internally; previously user id → FK 500).

Frontend (dedicated pages replace the read-only generic lists; 23/23 UI smoke tests via nginx pass):
- Appointments: status filters, create form (customer → service → **capable staff** → date/time), status action buttons, reschedule modal.
- Customers: create/edit + activate/deactivate. Staff: create/edit + **services-assignment** modal + activate/deactivate.
- Sales: multi-item sale modal with live totals, view (items/payments), void/refund. Inventory: stock-adjust modal.
- Payments: status filter, record payment, mark paid/refund/void/fail.
- Dashboard "+ New appointment" now opens the Appointments page. **STAFF can log in** (was hard-blocked).

---

## 🐛 Previously confirmed bugs (now fixed)

### ~~Bug 1 — Reports dashboard returns HTTP 500~~ ✅ Fixed
- `backend/routes/reports.js` used `starts\_at`, `total\_amount` etc. → `ER_PARSE_ERROR`.
- Now rewritten with clean SQL; returns correct dashboard data.

### ~~Bug 2 — Appointment times are 8 hours off~~ ✅ Fixed
- Backend ran UTC; now `TZ=Asia/Manila` + local datetime strings end-to-end.

### ~~Bug 3 — Customer status update crashed (500)~~ ✅ Fixed
- `customerForUser` could return `undefined` → `c.id` threw. Now clean 403/`[]`.

### ~~Bug 4 — Customers may set any status~~ ✅ Fixed
- Customers restricted to `CANCELLED`; ADMIN/STAFF keep full control.

---

## 🚧 Gaps (missing functionality)

### Backend
| Gap | Detail | Where |
| --- | ------ | ----- |
| No business hours / settings | Slot generation hardcoded 09:00–18:00, no closed days, no holiday/leave config. | `appointmentController.js` |
| No password reset / email | Forgot Password screen is a stub; no email service. | — |
| No tests / lint | No test framework, no lint script in any package.json (manual smoke scripts used). | — |
| No pagination/search | Large tables returned in full. | — |

### Frontend (admin)
| Gap | Detail |
| --- | ------ |
| Reports = Dashboard | `App.jsx` maps "Reports" to the same component. |
| No delete UI | Backend DELETE exists; only edit/status actions wired. |
| Settings placeholder | Static text only. |
| Hardcoded identity | "Admin"/"Administrator"/"A" avatar in Dashboard/Layout. |

### Mobile
| Gap | Detail |
| --- | ------ |
| Placeholders | Appointment History, Notifications, Settings = `Simple` (History could reuse the Appointments list; Notifications needs a backend). |
| Forgot password stub | No real flow (needs backend email/OTP). |
| Loading/empty states | Some screens; error toasts use `Alert` throughout. |

### Security / hardening (nice-to-have)
- Rate limit on login.
- Real `JWT_SECRET` + strong DB passwords for production.
- `CORS_ORIGIN` restricted (not `*`) for production.
- Token expiry handling on the web app (auto-redirect to login on 401).

---

## Database state (2026-08-12 reseed)

Volume was recreated, so the DB now **exactly matches** the seed:
```
users: 1=admin@salon.local (ADMIN)  ← the only user
customers: (none)  staff: (none)
```
All 11 tables exist. To reset again: `docker compose down -v && docker compose up -d --build` (⚠️ wipes data).

**Seed & password policy:** `001_demo_data.sql` ships the seed user's password **plaintext** (no bcrypt hashes in the repo). On backend boot, `normalizeSeedPasswords()` in `server.js` finds any `password_hash` not starting with `$2` and replaces it with a real bcrypt hash — so the file stays hash-free while the DB stores hashes. Verified: after boot the single admin row reads `$2b$12$…` and logs in with `admin@salon.local` / `password`. Old seed accounts (Mia, Ava, Jamie) removed.

## Continue reading

- [[02 - Roadmap]]
- [[10 - Troubleshooting]]
