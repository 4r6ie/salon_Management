# Troubleshooting

> Common errors, their root causes, and fixes. Add entries as you hit new issues.

## Reports dashboard shows all zeros / empty charts
- **Cause (FIXED):** `GET /api/reports/dashboard` used to return 500 due to escaped `\_` in `backend/routes/reports.js`. The frontend `.catch()` hides the error.
- **Current state:** fixed — the endpoint returns 200. If you still see zeros, open browser devtools → Network tab → check `/api/reports/dashboard` status.

## Migration fails: `Column 'service_id' cannot be used in a check constraint ... foreign key constraint ... referential action` (errno 3823)
- **Cause:** MySQL 8 won't allow a CHECK constraint to reference a column that is used in a FK with an explicit referential action (`ON DELETE/UPDATE ...`). The `sale_items` CHECK `chk_sale_items_type_reference` used `service_id`/`product_id`, which had `ON DELETE RESTRICT ON UPDATE CASCADE`.
- **Fix (applied):** removed the explicit FK actions on `fk_sale_items_service` and `fk_sale_items_product` in `backend/database/migrations/001_initial_schema.sql`. Default behavior is the same (RESTRICT on delete).
- **Rule of thumb:** if you add a CHECK that involves an id column that also has a FK, don't add explicit `ON DELETE/UPDATE` actions to that FK.

## Database is missing tables (e.g. `sale_items`, `payments`)
- **Cause:** the Docker volume was created from an older schema (migrations only auto-apply on first volume creation).
- **Fix:**
  ```powershell
  docker compose exec backend npm run migrate
  ```
  Or for a guaranteed clean state: `docker compose down -v && docker compose up -d --build` (wipes data).

## Dashboard loads but API calls fail (web dev mode)
- **Cause:** Vite dev server has no `/api` proxy. axios uses `baseURL '/api'`.
- **Fix:** create `frontend/.env` with `VITE_API_URL=http://localhost:5000/api`, restart `npm run dev`.

## Mobile app can't reach the API
- **Cause:** `mobile/services/api.js` `API_URL` is the wrong IP.
- **Fix:** use your PC's LAN IPv4 (`ipconfig`); phone + PC on same Wi-Fi. Emulator: `10.0.2.2`.

## Appointment "time already taken" (409) even though slots looked free
- **Check:** timezone mismatch (FIXED in Phase 0 — containers now run `Asia/Manila`, mobile sends local time). If you re-added `Z`/UTC anywhere, times drift again. Note: 409 here usually means the slot genuinely got booked first (correct behavior).

## 500 "Internal server error" when a customer updates appointment status
- **Cause (FIXED):** user had no `customers` row → `c.id` threw. Now returns a clean 403/empty list instead.

## Booking fails: "Selected staff cannot perform this available service"
- **Cause:** correct behavior. That staff isn't in `staff_services` for the service.
- **Fix:** the mobile SelectStaff screen should filter by capability (roadmap Phase 2).

## `ER_DUP_ENTRY` on register / create
- **Cause:** email or SKU already exists.
- **API returns:** `409 A record with that value already exists`.

## Port conflicts
- `3306` → Laragon MySQL vs Docker. Keep `MYSQL_HOST_PORT=3307` in `.env`.
- `80` → Nginx. Change `NGINX_PORT` if taken.
- `8080` → phpMyAdmin. Change `PHPMYADMIN_PORT`.

## Migrations/seeds not applied
- **Docker:** only applied on **first volume creation**. On an existing volume:
  ```powershell
  docker compose exec backend npm run migrate
  docker compose exec backend npm run seed
  ```
- **Fresh start (wipes data!):**
  ```powershell
  docker compose down -v
  docker compose up -d --build
  ```

## `docker compose exec mysql` password warning
- Normal — mysql CLI prints a warning when password is on the command line. Ignore in dev.

## Login returns "Administrator access required"
- The web dashboard is intentionally ADMIN-only (`Login.jsx:16`). STAFF/CUSTOMER must use the mobile app (until roadmap Phase 1 adds STAFF login).

## Seeing SQL like `starts\_at` in error messages
- That was the invalid escaping from Bug 1 (now fixed in `reports.js`). General rule: never put `\` inside column names in `backend/` SQL — it's a syntax error.

## Continue reading
- [[01 - Current Status]]
- [[02 - Roadmap]]
- [[01 - Setup & Deployment]]
