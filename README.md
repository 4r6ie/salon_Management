# Salon Management and Appointment System

Full-stack salon system: Express/MySQL REST API, Expo customer mobile application, and React/Tailwind admin dashboard. MySQL 8 works through either Laragon or Docker.

## Project layout

```text
backend/       Express API, database migration and seed scripts
mobile/        Expo React Native customer application
frontend/      Vite React/Tailwind administrative dashboard
```

## Backend architecture

The backend uses an object-oriented composition-root pattern:

- `backend/app.js` — `SalonApplication` configures Express and mounts routers.
- `backend/server.js` — creates shared dependencies once and injects them into controllers.
- `backend/controllers/` — HTTP-facing controller classes; validation and response mapping live here.
- `backend/services/` — reusable data-access and domain services, independent of Express.
- `backend/routes/` — declarative URL, middleware, and controller wiring only.

When adding a feature, create a service class for its data/domain operations, inject it into a controller class, then pass that controller to a small router factory. This keeps routes thin and makes controllers independently testable with a mocked service or database.

## Docker mode

1. Copy `.env.example` to `.env` and replace the example passwords and JWT secret.
2. Run:

```powershell
docker compose up -d
docker compose ps
docker compose logs -f backend
```

MySQL runs with a persistent `mysql_data` Docker volume. Its migration and seed scripts are applied automatically only when that volume is first created. To stop normally:

```powershell
docker compose down
```

Use `docker compose down -v` only when you explicitly intend to delete the Docker database volume.

The Docker backend connects internally as `mysql:3306`. The default exposed Windows port is `3307`, avoiding a conflict with Laragon. If it is free, set `MYSQL_HOST_PORT=3306` in `.env`.

Run migrations/seeds against an existing Docker database:

```powershell
docker compose exec backend npm run migrate
docker compose exec backend npm run seed
docker compose exec mysql mysql -u salon_user -p salon_management
```

## Laragon / local MySQL mode

Start MySQL in Laragon and create `backend/.env` from `backend/.env.example`. Keep `DB_HOST=localhost` and use your Laragon credentials. Then:

```powershell
cd backend
npm install
npm run migrate
npm run seed
npm run dev
```

The local route is: **Backend → localhost:3306 → Laragon MySQL**.

Do not run Laragon MySQL and Docker MySQL on host port 3306 simultaneously. In Docker mode the route is: **Backend container → mysql:3306 → MySQL container**. Host port `3307` is only for Windows tools such as Workbench.

## Web admin

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). Set `VITE_API_URL` in `frontend/.env` if the API is not at `http://localhost:5000/api`.

## Nginx deployment

Docker Compose now runs Nginx as the public entry point. It serves the compiled admin dashboard and proxies `/api/*` requests to the Express backend. After `docker compose up -d --build`, open `http://localhost` (or `http://localhost:${NGINX_PORT}` when configured). The backend port is no longer published by Docker; use Nginx for API calls at `/api`.

## Database UI

phpMyAdmin is available at `http://localhost:8080` (or the `PHPMYADMIN_PORT` value in `.env`). Sign in with the Docker MySQL credentials from `.env`: server `mysql`, username `${MYSQL_USER}`, password `${MYSQL_PASSWORD}`, and database `${MYSQL_DATABASE}`. Use the MySQL root account only for administration tasks.

## Mobile app

```powershell
cd mobile
npm install
npm run start
```

Before opening Expo on a physical device, change `mobile/services/api.js` from the example IP to this Windows machine's LAN IPv4 address. Find it with:

```powershell
ipconfig
```

For example: `http://192.168.1.100:5000/api`. Phone and computer must be on the same network.

- `localhost` / `127.0.0.1`: the current device itself.
- Computer LAN IP: use for a physical Android/iOS device.
- Android emulator: use `http://10.0.2.2:5000/api` for an API on the host machine.
- iOS simulator: usually accepts `http://localhost:5000/api`.

## Seed accounts

Development seed accounts use password `password`:

- `admin@salon.local` — ADMIN
- `mia.santos@salon.local` — STAFF
- `jamie.cruz@example.com` — CUSTOMER

Change or remove these data before production.

## Database administration

Laragon / terminal:

```powershell
mysql -u root -p salon_management
mysqldump -u root -p salon_management > salon_management_backup.sql
mysql -u root -p salon_management < salon_management_backup.sql
```

For Docker use `docker compose exec mysql` before the `mysql` or `mysqldump` command. phpMyAdmin/Laragon tools connect to `localhost:3306`; Docker clients connect to `localhost:3307` by default using `salon_user` and the values in `.env`.

## API overview

`/api/auth`, `/api/customers`, `/api/staff`, `/api/services`, `/api/appointments`, `/api/products`, `/api/inventory`, `/api/sales`, `/api/payments`, and `/api/reports/dashboard` are implemented. Protected routes require `Authorization: Bearer <JWT>`. Product sales reduce inventory and create inventory history in the same database transaction. Appointment creation checks staff capability, service duration, and overlapping appointments transactionally.
