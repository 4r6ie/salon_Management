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

## Phase 1 — Core admin workflows

Backend first, then wire the UI:

- [ ] **User management API** — admin endpoints to create staff/customers, list users, deactivate, change role (fills the blocked `POST /customers|/staff` gap).
- [ ] **staff_services API** — `GET/POST/DELETE /staff/:id/services` (assign capabilities).
- [ ] **Appointments API** — `GET /:id`, reschedule endpoint; enforce status rules; block booking outside business hours / in the past.
- [ ] **Sales API** — `GET /:id` (with items), void/refund with stock reversal.
- [ ] **Payments API** — record partial payments, mark paid/refunded.

Frontend:
- [ ] Appointments page: list with filters, create form, status actions (Confirm / Start / Complete / Cancel / No-show).
- [ ] Customers page: create/edit (uses user-management API), view history.
- [ ] Staff page: create/edit + assign services (`staff_services`).
- [ ] Sales page: new-sale modal (pick customer, add service/product items, discount, payment method) + view/void.
- [ ] Inventory page: stock adjust button (already has API) + low-stock highlight.
- [ ] Payments page: list with filter by status/method.
- [ ] Dashboard "+ New appointment" → opens appointment form.
- [ ] STAFF login allowed (backend already supports it).
- [ ] Reports page: separate from Dashboard or fix/reuse.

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
