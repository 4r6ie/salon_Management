# Setup & Deployment

## Environment files

| File | Used by | Purpose |
| ---- | ------- | ------- |
| `.env` (root) | docker-compose | Docker DB + backend env (mounted via `environment:`), ports, JWT |
| `backend/.env` | backend (local mode) | local MySQL connection (`dotenv`) |
| `frontend/.env` | Vite | optional `VITE_API_URL` |
| `mobile/services/api.js` | mobile | hardcoded `API_URL` |

> `.gitignore` excludes all `.env` files (`!.env.example`), so secrets never get committed.

## Option A — Docker (recommended)

```powershell
# 1. Copy & edit env (set real passwords + JWT_SECRET)
Copy-Item .env.example .env

# 2. Build & start
docker compose up -d --build

# 3. Check
docker compose ps
docker compose logs -f backend
```

**What you get:**
- MySQL 8.4 on host port **3307** (internal `mysql:3306`) — `mysql_data` volume persists data.
- phpMyAdmin → `http://localhost:8080` (server `mysql`, user/password from `.env`).
- Backend → internal only, reachable via Nginx proxy.
- Nginx → `http://localhost` serves the admin dashboard, proxies `/api/*`.

**Migration/seed:** applied automatically only on first volume creation. Re-run manually:
```powershell
docker compose exec backend npm run migrate
docker compose exec backend npm run seed
docker compose exec mysql mysql -u salon_user -p salon_management
```

**Stop / wipe:**
```powershell
docker compose down        # stop, keep DB volume
docker compose down -v     # ⚠️ deletes the database volume too
```

### Port conflicts
- `MYSQL_HOST_PORT=3307` avoids Laragon's 3306. If you want 3306, set it in `.env` (and stop Laragon MySQL).
- `NGINX_PORT=80`, `PHPMYADMIN_PORT=8080` — change in `.env` if taken.

## Option B — Laragon / local MySQL

```powershell
# 1. Start MySQL in Laragon
# 2. Create DB + copy backend env
mysql -u root -e "CREATE DATABASE IF NOT EXISTS salon_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
Copy-Item backend\.env.example backend\.env   # set your Laragon credentials

# 3. Run backend
cd backend
npm install
npm run migrate
npm run seed
npm run dev        # http://localhost:5000

# 4. Run frontend (separate terminal)
cd frontend
npm install
# create frontend/.env with: VITE_API_URL=http://localhost:5000/api
npm run dev        # http://localhost:5173
```

> ⚠️ Don't run Laragon MySQL and Docker MySQL on host 3306 at the same time.

## Mobile setup

```powershell
cd mobile
npm install
npm run start
```
- Change `mobile/services/api.js` → `API_URL = 'http://<PC-LAN-IP>:5000/api'`.
- Phone + PC same network; Android emulator uses `10.0.2.2`.

## Web app — production build (no Docker)

```powershell
cd frontend
npm run build          # dist/
npm run preview        # serve dist + set VITE_API_URL
```

## Production checklist

- [ ] Change `JWT_SECRET` to a long random string.
- [ ] Change MySQL passwords (`.env`) — `root_password`/`salon_password` are dev placeholders.
- [ ] Replace/remove seed accounts (all use password `password`).
- [ ] Set `CORS_ORIGIN` to your real domain instead of `*`.
- [ ] Serve over HTTPS (reverse proxy in front of Nginx).

## Continue reading

- [[10 - Troubleshooting]]
- [[08 - Project Status]]
