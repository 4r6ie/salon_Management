# Backend Overview

> Express 4 REST API, ESM, MySQL 8. Run with `npm run dev` (or `npm start`).

## File map

| Path | Purpose |
| ---- | ------- |
| `app.js` | `SalonApplication` — Express wiring, CORS, JSON, `/health`, error handling |
| `server.js` | Composition root — builds services/controllers, mounts all routers, calls `.listen()` |
| `config/env.js` | Loads & validates env (fails fast if `DB_HOST`/`DB_USER`/`DB_NAME`/`JWT_SECRET` missing) |
| `config/db.js` | mysql2 pool export |
| `controllers/authController.js` | register / login / me / updateMe |
| `controllers/resourceController.js` | Generic CRUD service + controller (customers, staff, services, products) |
| `controllers/appointmentController.js` | list / availability / create / updateStatus |
| `controllers/salesController.js` | list / create (transactional) |
| `routes/auth.js` | `/api/auth/*` |
| `routes/resources.js` | router factory for `/api/{customers,staff,services,products}` |
| `routes/appointments.js` | `/api/appointments/*` |
| `routes/sales.js` | `/api/sales` |
| `routes/inventory.js` | `/api/inventory` (list + `/adjust`) |
| `routes/payments.js` | `/api/payments` |
| `routes/reports.js` | `/api/reports/dashboard` |
| `middleware/auth.js` | `authenticate` (JWT verify), `authorize(...roles)` |
| `middleware/errors.js` | `notFound`, `errorHandler` |
| `services/users.js` | `UserService` + legacy function adapters |
| `utils/asyncHandler.js` | wraps async route handlers so thrown errors reach errorHandler |
| `database/run-sql.js` | runs migration/seed SQL files |

## Routers mounted in `server.js`

```text
/api/auth          /api/customers   /api/staff
/api/services      /api/products    /api/appointments
/api/sales         /api/inventory   /api/payments
/api/reports
```

## Public vs protected

| Router | Public? | Notes |
| ------ | ------- | ----- |
| `/api/services`, `/api/staff` | ✅ GET public | mobile catalog |
| `/api/customers`, `/api/products` | 🔒 ADMIN/STAFF | |
| `/api/appointments` | 🔒 any role | customer sees own only |
| `/api/sales`, `/api/inventory`, `/api/payments`, `/api/reports` | 🔒 ADMIN/STAFF | |
| write ops (create/update/delete resources) | 🔒 ADMIN only | |

## Interesting design decisions

1. **Generic CRUD** (`resourceController.js`) — resource metadata (table, allowed fields) lives in a private `resources` map so table names never come from the request.
2. **Customers & staff cannot be created via the generic router** (returns 400 "Create through user management") — but **that user-management endpoint does not exist yet** → see [[08 - Project Status]].
3. **Appointment/sales controllers import `db` directly** instead of receiving it by injection (inconsistent with `server.js` pattern, works fine).
4. **Legacy adapters** in `services/users.js` keep existing modules working while the codebase migrates to injected `UserService`.

## Continue reading

- [[02 - API Reference]]
- [[03 - Auth & Permissions]]
- [[01 - System Architecture]]
