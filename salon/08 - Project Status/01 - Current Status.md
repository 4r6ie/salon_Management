# Current Status

> Snapshot: 2026-08-12 — verified against the running Docker stack.
> **UPDATE (2026-08-12): Phase 0 complete — Bugs 1–4 fixed & verified. See below.**

**Verdict:** solid foundation (good schema, transactional business logic, working booking flow) but **not production-ready**. Phase 0 bugs are fixed; the remaining work is feature gaps in [[02 - Roadmap]].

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
| No staff/customer user management | `POST /customers` and `POST /staff` are hard-blocked ("Create through user management"), but **no such endpoint exists**. No way to add staff/customers, change roles, or deactivate users. | `resourceController.js:209` |
| No `staff_services` API | Can't assign which services a staff can perform after setup. | (missing) |
| No `GET /sales/:id` | Can't view a sale's line items. | `sales.js` |
| No void/refund | `sales.status` supports VOIDED/REFUNDED but no endpoint to do it; no stock reversal on void. | `salesController.js` |
| Payments read-only | Only auto-created with each sale; no partial/refund/status endpoints. | `payments.js` |
| No single appointment GET | `GET /appointments/:id` missing (mobile Details is a placeholder). | `appointments.js` |
| No business hours / settings | Slot generation hardcoded 09:00–18:00, no closed days, no holiday/leave. | `appointmentController.js:72` |
| No password reset / email | Forgot Password screen is a stub; no email service. | — |
| No tests / lint | No test framework, no lint script in any package.json. | — |

### Frontend (admin)
| Gap | Detail |
| --- | ------ |
| Read-only pages | Customers, Staff, Appointments, Inventory, Sales, Payments have **no actions** (no add/edit/delete/status/sale). Only Services & Products editable. |
| "+ New appointment" dead | Dashboard button has no handler. |
| STAFF can't login | `Login.jsx:16` blocks any non-ADMIN. |
| Reports = Dashboard | `App.jsx:38` maps "Reports" to the same component. |
| No delete UI | Backend DELETE exists; no button anywhere. |
| Settings placeholder | Static text only. |
| Hardcoded identity | "Admin"/"Administrator"/"A" avatar in Dashboard/Layout. |

### Mobile
| Gap | Detail |
| --- | ------ |
| No date picker | `SelectDate` uses today only (`BookingScreens.js:145`). |
| Staff not filtered | `SelectStaff` shows all staff; no `staff_services` check → booking fails at Confirm. |
| No cancel/reschedule | No UI even though API supports status changes. |
| List not refreshed | Appointments tab loads once; no refresh on focus/after booking. |
| Placeholders | Appointment Details/History, Notifications, Edit Profile, Settings = `Simple`. |
| Forgot password stub | No real flow. |

### Security / hardening (nice-to-have)
- Rate limit on login.
- Real `JWT_SECRET` + strong DB passwords for production.
- `CORS_ORIGIN` restricted (not `*`) for production.
- Token expiry handling on the web app (auto-redirect to login on 401).

---

## Database state (after Phase 0 reset)

The volume was recreated on 2026-08-12, so the DB now **exactly matches** the seed:
```
users: 1=admin 2=mia(STAFF) 3=ava(STAFF) 4=jamie(CUSTOMER)
customers: id 1 → user 4 (jamie)
```
All 11 tables exist. To reset again: `docker compose down -v && docker compose up -d --build` (⚠️ wipes data).

## Continue reading

- [[02 - Roadmap]]
- [[10 - Troubleshooting]]
