# Current Status

> Snapshot: 2026-08-12 — verified against the running Docker stack.
> **UPDATE (2026-08-12): Phase 0–2 complete; Phase 3 backend + admin/mobile UI done (see below). Remaining Phase 4 is production readiness.**

**Verdict:** solid foundation (good schema, transactional business logic, working booking flow) but **not production-ready**. Phases 0–3 done; remaining work is Phase 4 in [[02 - Roadmap]].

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
- **Password reset (finalized 2026-08-12)** — `POST /auth/forgot-password` issues a 6-digit code (SHA-256 hashed, `password_resets` table, 15-min expiry) and `POST /auth/reset-password` redeems it in a transaction. Real **Forgot Password** + **Reset Password** mobile screens replace the stub. Code is returned in the dev API response until Phase 4 adds email delivery.
- `Button`/`Card` gained `disabled`/`style` props.

> Verification: Android bundle exports cleanly (733 modules). Full customer flow exercised against the live backend: capable-staff filter → availability slots → create appointment → GET details → reschedule → cancel — all passed.

---

## ✅ Phase 3 — business logic & polish (completed, code-verified)

> Backend shipped in commit `a081f81`; admin + mobile UI shipped as the follow-up. Frontend Vite production build passes (898 modules); Android bundle exports cleanly (734 modules). Not yet smoke-tested against the live Docker stack.

- **Business settings backend** — `settings` KV table (migration `002_phase3.sql`), `GET/PATCH /api/settings` (ADMIN) + `GET /api/settings/public`; `business_hours` (open/close/slot/closed weekdays) and `closed_dates` defaults seeded.
- **Appointment slots honour settings** — `available()`, `create()`, `reschedule()` read business hours, closed weekdays, and **closed dates**; staff on leave are excluded from availability and booking.
- **Staff leave** — `staff_leaves` table + `GET/POST/DELETE /api/staff-leaves` (ADMIN), audited (`LEAVE_CREATE` / `LEAVE_DELETE`).
- **Admin Settings page** (`frontend/src/pages/Settings.jsx`) — edit business hours, toggle closed weekdays, add/remove closed dates, manage staff leave.
- **Commission report** — `GET /api/reports/commission?from=&to=` (per-staff sales, service revenue, commission from `staff.commission_rate`) + totals.
- **Admin Reports page** (`frontend/src/pages/Reports.jsx`) — date range picker, KPI cards, per-staff commission table. `App.jsx` now maps **Reports** to the real page (was Dashboard).
- **In-app notifications** — `notifications` table + `GET/PATCH /api/notifications` (list, unread-count, mark read/all). Created on appointment **book / reschedule / status change** (`appointmentController.js`).
- **Admin notification bell** — header bell in `Layout.jsx` with unread badge, drop-down panel, mark-all-read, tap-to-read.
- **Mobile Notifications screen** — replaces the `Simple` placeholder (`MainScreens.js`), wired into the app stack.
- **Rate limiting** — `apiLimiter` (`express-rate-limit`) applied globally in `app.js` (`trust proxy` for Nginx).
- **Pagination + server-side search** — `utils/pagination.js` (`parsePagination`/`sendRows`/`countQuery`/`like`) wired into appointments, sales, inventory, payments, users, resources, audit, notifications (legacy array response kept for mobile when no `?page/limit/search`).
- **Audit trail** — `audit_log` table + `AuditService` + `GET /api/audit` (ADMIN). Logged: appointment status/reschedule, sales void/refund, inventory adjust, payment status, staff leave, user admin actions. `performed_by_user_id` already populated on `inventory_transactions`.
- **Web error toasts** — all `alert()` calls replaced with the `Toast` system (`Toast.jsx` + `useToast`).
- **Mobile states** — loading / empty / error states added to Services, SelectStaff, SelectTime, Reschedule, My Appointments, Notifications; Login/Register buttons disable while busy.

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
| ~~No business hours / settings~~ | ✅ Done — `settings` KV store + business rules wired into slot generation/booking. | `appointmentController.js`, `services/settings.js` |
| ~~No password reset / email~~ | ✅ Password reset via 6-digit OTP (`/auth/forgot-password`, `/auth/reset-password`); no email service yet — code returned in the dev API response, SMTP deferred to Phase 4. | `authController.js` |
| No tests / lint | No test framework, no lint script in any package.json (manual smoke scripts used). | — |
| ~~No pagination/search~~ | ✅ Done — `utils/pagination.js` wired into all list routes. | — |

### Frontend (admin)
| Gap | Detail |
| --- | ------ |
| ~~Reports = Dashboard~~ | ✅ Done — real Reports page with the commission report. |
| No delete UI | Backend DELETE exists; only edit/status actions wired. |
| ~~Settings placeholder~~ | ✅ Done — Settings page (business hours, closed dates, staff leave). |
| Hardcoded identity | "Admin"/"Administrator"/"A" avatar in Dashboard/Layout. |

### Mobile
| Gap | Detail |
| --- | ------ |
| ~~Notifications placeholder~~ | ✅ Done — real Notifications screen wired to `/api/notifications`. |
| Placeholders | Appointment History, Settings = `Simple`. |
| ~~Forgot password stub~~ | ✅ Done — real Forgot Password + Reset Password screens (OTP flow). |
| ~~Loading/empty states~~ | ✅ Done — loading/empty/error states across booking, appointments, notifications. |

### Security / hardening (nice-to-have)
- ✅ Rate limit on login — global `apiLimiter`.
- Real `JWT_SECRET` + strong DB passwords for production.
- `CORS_ORIGIN` restricted (not `*`) for production.
- ✅ Token expiry handling — 401 with a stored token auto-logs out to the login screen (`api.js` interceptor).

---

## Database state (2026-08-12 reseed)

Volume was recreated, so the DB now **exactly matches** the seed. Demo accounts (all password `password`):
```
1 admin@salon.local  ADMIN    — system admin
2 staff@salon.local  STAFF    — Maria Santos, Senior Stylist (bookable)
3 manager@salon.local MANAGER — Juan Dela Cruz, Salon Manager (staff row, not bookable)
4 customer@salon.local CUSTOMER — Ana Reyes (customer profile)
```
`staff_services` links staff #1 to all 4 seeded services. To reset the DB to this exact state: `docker compose down -v && docker compose up -d --build` (⚠️ wipes data).

**Applying to an existing DB:** the running volume only runs init scripts once, so databases created before the MANAGER role existed need `npm run migrate` in `backend/` — `002_phase3.sql` now includes the `ALTER TABLE users MODIFY role ENUM(...)` that adds `MANAGER`. For pre-existing DBs also run `npm run seed` (or `docker compose down -v && up`) to get the demo accounts.

**Seed & password policy:** `001_demo_data.sql` ships seed passwords **plaintext** (no bcrypt hashes in the repo). On backend boot, `normalizeSeedPasswords()` in `server.js` finds any `password_hash` not starting with `$2` and replaces it with a real bcrypt hash — so the file stays hash-free while the DB stores hashes. Verified: after boot the admin row reads `$2b$12$…` and logs in with `admin@salon.local` / `password`. Old seed accounts (Mia, Ava, Jamie) removed.

## Continue reading

- [[02 - Roadmap]]
- [[10 - Troubleshooting]]
