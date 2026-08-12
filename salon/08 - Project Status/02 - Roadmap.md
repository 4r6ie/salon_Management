# Roadmap

> Prioritized plan to finish the project. Check items off as you go.
> Work with [[02 - API Reference]] and [[01 - Database Schema]] open.

## Phase 0 — Emergency fixes ✅ DONE (2026-08-12)

- [x] **Fix reports SQL** — removed `\` escapes in `backend/routes/reports.js`. `GET /api/reports/dashboard` now returns 200. (Bug 1)
- [x] **Fix timezone** — `TZ=Asia/Manila` on mysql + backend; mobile sends local time; controller stores local datetime strings. (Bug 2)
- [x] **Harden customer appointment endpoints** — 403/[] instead of crash when a CUSTOMER has no profile. (Bug 3)
- [x] **Restrict appointment status** — customers can only `CANCELLED`; ADMIN/STAFF the rest. (Bug 4)
- [x] **Fix migration for MySQL 8.4** — `sale_items` CHECK conflicted with FK referential actions (error 3823); removed explicit FK actions on `service_id`/`product_id`.
- [x] Recreate DB with fresh seed for clean test data (`docker compose down -v && up`).

> Details & verification results in [[01 - Current Status]].

## Phase 1 — Core admin workflows ✅ DONE (2026-08-12)

Backend first, then wire the UI:

- [x] **User management API** — `GET/POST/PATCH /api/users` (ADMIN): create staff/customers (+profiles in a transaction), list, deactivate, role changes. Fills the blocked `POST /customers|/staff` gap.
- [x] **staff_services API** — `GET /capable`, `GET/POST/DELETE /:staffId/services` (mounted at `/api/staff-services`).
- [x] **Appointments API** — `GET /:id`, `PATCH /:id/reschedule`; status transition rules; booking blocked in the past & outside 09:00–18:00.
- [x] **Sales API** — `GET /:id` (items + payments), `POST /:id/void` (stock reversal via RETURN txns), `POST /:id/refund`.
- [x] **Payments API** — `POST /` record payment, `PATCH /:id` status/paid_at.
- [x] **`customerId` fix** — appointment & sale create now accept a `users.id` *or* a `customers.id` (resolved internally).

Frontend (dedicated pages replacing the read-only generic list):
- [x] Appointments page: status filters, create form (customer → service → capable staff → date/time), status actions (Confirm / Start / Complete / Cancel / No-show), reschedule modal.
- [x] Customers page: create/edit (via `/api/users`), activate/deactivate.
- [x] Staff page: create/edit + assign services checkbox modal (`staff_services`), activate/deactivate.
- [x] Sales page: new-sale modal (walk-in/customer, staff, payment method, discount, multi-item builder with live totals) + view (items & payments) + void/refund.
- [x] Inventory page: stock adjust modal (STOCK_IN/OUT/ADJUSTMENT).
- [x] Payments page: status filter, record-payment modal, mark paid/refund/void/fail buttons.
- [x] Dashboard "+ New appointment" → navigates to the Appointments page.
- [x] STAFF login allowed (was hard-blocked at `Login.jsx`; backend already supported it).
- [x] **Reports page** — real page with date-range KPI cards + per-staff commission table (shipped with Phase 3).

> Verification: 43/43 backend endpoint tests + 23/23 UI workflow smoke tests via nginx all pass. New frontend pages compile in the Vite production build. Details in [[01 - Current Status]].

## Phase 2 — Mobile completeness ✅ DONE (2026-08-12)

- [x] **Date picker** — new `DatePicker` component in `SelectDate`/`Reschedule` (next 30 days, past days & **Sundays** disabled).
- [x] **Filter staff by capability** — `SelectStaff` now calls `GET /staff-services/capable?serviceId=` (shows "no staff" message when empty) instead of listing all staff.
- [x] **Cancel / reschedule** — quick "Cancel" on the list card; full Actions on the new **Appointment Details** screen (Cancel + Reschedule, both status-gated).
- [x] **Refresh on focus** — `useFocusEffect` on My Appointments + Details (refetch after booking, cancelling, rescheduling).
- [x] **Profile editing** — new **Edit Profile** (PATCH `/auth/me`: name/phone) and **Change Password** (new `POST /auth/change-password`, verifies current password) screens.
- [x] **Appointment Details screen** — real screen using `GET /appointments/:id` (service, staff, time, price, notes, ref, status).
- [x] **Notifications screen** — real screen wired to `/api/notifications` (unread bold, mark-read/mark-all).
- [x] **Password reset** — `POST /auth/forgot-password` (6-digit code, 15-min expiry) + `POST /auth/reset-password`; real Forgot Password + Reset Password mobile screens. Code is returned in the API response for development — email delivery is still Phase 4.

> Verification: Android JS bundle exports cleanly (733 modules); full flow (capable-staff → availability → create → details → reschedule → cancel) exercised against the live backend; `POST /auth/change-password` verified incl. wrong-password 401. Details in [[01 - Current Status]].

## Phase 3 — Business logic & polish ✅ DONE (2026-08-12)

- [x] Business hours config (`settings` table + admin Settings UI), closed days, staff leave (admin Settings page).
- [x] Commission report (`GET /api/reports/commission`, admin Reports page).
- [x] Email/notification on booking/status change — in-app notifications table + admin bell + mobile Notifications screen (email deferred to Phase 4 with an SMTP service).
- [x] Rate limiting (`express-rate-limit`) on login/register — global `apiLimiter`.
- [x] Pagination + server-side search for large tables (`utils/pagination.js`).
- [x] Audit: `performed_by_user_id` populated; `audit_log` for destructive ops + `GET /api/audit`.
- [x] Error toasts in web instead of `alert()`.
- [x] Loading/empty/error states in mobile (Services, SelectStaff, SelectTime, Reschedule, Appointments, Notifications).

## Phase 4 — Production readiness

- [ ] Real `JWT_SECRET`, strong MySQL passwords, restricted `CORS_ORIGIN`.
- [ ] Remove/replace seed accounts.
- [ ] HTTPS (reverse proxy + TLS cert).
- [ ] Backups automation (`mysqldump` cron or Docker volume backup).
- [ ] Tests: at least backend integration tests for appointments/sales; add `test` scripts.
- [ ] Lint + format scripts (`eslint`, `prettier`).
- [ ] CI/CD if deploying to a server.

---

### Suggested next actions (this week)

1. Fix the 4 bugs in Phase 0 (each is small — total ~1–2 hours).
2. Recreate the dev DB for clean data.
3. Start Phase 1: user management + staff_services APIs (unblocks the biggest missing workflows).
4. Wire the admin Appointments + Sales pages.

---
