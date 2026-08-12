# System Architecture

## High-level diagram

```mermaid
flowchart TB
    subgraph Docker [Docker Compose]
        NG[Nginx :80] --> FE[Frontend static build]
        NG -->|proxy /api| BE[Backend Express :5000]
        BE --> DB[(MySQL 8.4 :3306 internal)]
        PMA[phpMyAdmin :8080] --> DB
    end
    M[Mobile App] -->|HTTP :5000 LAN IP| BE
    BE -.->|port 3307 host| DB
```

- Public entry point (browser): **http://localhost:80** (Nginx) → serves React build, proxies `/api/*` to backend.
- Backend port **5000 is NOT published** to the host in Docker mode — only reachable via Nginx proxy or from inside the network.
- Mobile app talks **directly** to `http://<PC-LAN-IP>:5000/api`.
- MySQL is exposed to the host on **3307** (avoids Laragon conflict on 3306).

## Backend layering

The backend uses a **composition root** pattern (`backend/server.js` creates all dependencies once and injects them).

```mermaid
flowchart LR
    R[Route files] --> C[Controllers]
    C --> S[Services]
    C --> DB[(mysql2 pool)]
    S --> DB
```

| Layer | Location | Responsibility |
| ----- | -------- | -------------- |
| Composition root | `backend/server.js` | Builds services/controllers, mounts routers |
| App | `backend/app.js` | `SalonApplication` — sets up Express, CORS, JSON, health check, error handling |
| Config | `backend/config/env.js`, `db.js` | Env validation + MySQL connection pool |
| Routes | `backend/routes/*.js` | Declarative URL → middleware → controller wiring |
| Controllers | `backend/controllers/*.js` | HTTP handling, zod validation, response mapping |
| Services | `backend/services/users.js`, `backend/controllers/resourceController.js` (`ResourceService`) | Data access / domain logic, Express-free |
| Middleware | `backend/middleware/auth.js`, `errors.js` | JWT auth, role auth, error/not-found handlers |

### Key files

| File | Role |
| ---- | ---- |
| `server.js` | Wires everything: auth, resource, appointments, sales, inventory, payments, reports routers |
| `app.js` | Express app factory; `/health` endpoint; notFound + errorHandler |
| `routes/resources.js` | Generic CRUD router factory for customers/staff/services/products |
| `controllers/resourceController.js` | Generic CRUD service + controller (metadata-driven, SQL never from user input) |
| `controllers/appointmentController.js` | Availability + create (transactional overlap check) + status update |
| `controllers/salesController.js` | Sale creation transaction: items → stock → inventory history → payment |

### Notes / inconsistencies

- `server.js` injects services for auth/resource routes, but `appointmentController.js` and `salesController.js` **import the db singleton directly** — fine, but not consistent with injection pattern.
- `services/users.js` has injected `UserService` + legacy module-level function adapters (`customerForUser`, etc.). New code should use `UserService`.

## Database access pattern

- `config/db.js` exports a `mysql2/promise` **pool** (connectionLimit 10).
- Simple queries: `await db.query(sql, params)`.
- Multi-statement writes: `const c = await db.getConnection(); await c.beginTransaction(); ... await c.commit();` with `rollback()` in catch and `release()` in finally.

## Where each app's files live

```text
backend/
  app.js, server.js, package.json
  config/{db,env}.js
  controllers/{auth,resource,appointment,sales}Controller.js
  routes/{auth,resources,appointments,inventory,payments,reports,sales}.js
  middleware/{auth,errors}.js
  services/users.js
  utils/asyncHandler.js
  database/migrations/001_initial_schema.sql
  database/seeds/001_demo_data.sql
  database/run-sql.js

frontend/
  src/App.jsx               (auth state + page switching)
  src/pages/{Login,Register,Dashboard,Resource}.jsx
  src/components/Layout.jsx (sidebar + header)
  src/services/api.js       (axios instance with JWT interceptor)

mobile/
  App.js                    (navigators)
  screens/{AuthScreens,BookingScreens,MainScreens}.js
  context/AuthContext.js
  components/UI.js
  services/api.js
```

## Continue reading

- [[02 - How a Request Flows]]
- [[03 - Database]]
- [[04 - Backend]]
