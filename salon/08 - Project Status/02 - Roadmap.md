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
- [ ] ~~Reports page: separate from Dashboard~~ — deferred; Dashboard chart reuse is fine for now.

> Verification: 43/43 backend endpoint tests + 23/23 UI workflow smoke tests via nginx all pass. New frontend pages compile in the Vite production build. Details in [[01 - Current Status]].

## Phase 2 — Mobile completeness

- [ ] **Date picker** in `SelectDate` (next 30 days, disable past/Sundays).
- [ ] **Filter staff** by `staff_services` (fetch available staff for the chosen service).
- [ ] Cancel / reschedule appointment from "My Appointments".
- [ ] Refresh lists on tab focus (`useFocusEffect`) and after booking.
- [ ] Real Profile editing (PATCH `/auth/me`), change password.
- [ ] Appointment Details screen (uses `GET /appointments/:id`).
- [ ] Notifications (if desired — no backend/table yet).
- [ ] Password reset flow (needs backend email/OTP).

## Phase 3 — Business logic & polish

- [ ] Business hours config (table + admin Settings UI), closed days, staff leave.
- [ ] Commission report (uses `staff.commission_rate` + sales).
- [ ] Email/notification on booking/status change.
- [ ] Rate limiting (`express-rate-limit`) on login/register.
- [ ] Pagination + server-side search for large tables.
- [ ] Audit: `performed_by_user_id` everywhere; audit log for destructive ops.
- [ ] Error toasts in web instead of `alert()`.
- [ ] Loading/empty/error states in mobile.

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
