# Tech Stack

Every library currently in use, why it's there, and the version.

## Backend — `backend/`

| Library | Version | Purpose |
| ------- | ------- | ------- |
| express | ^4.19.2 | HTTP server & routing |
| mysql2 | ^3.11.0 | MySQL driver (`promise` API + connection pool) |
| bcrypt | ^5.1.1 | Password hashing (cost factor 12) |
| jsonwebtoken | ^9.0.2 | JWT issuance/verification |
| zod | ^3.23.8 | Request validation |
| cors | ^2.8.5 | CORS headers |
| dotenv | ^16.4.5 | `.env` loading |

- Module system: **ESM** (`"type": "module"`)
- Scripts: `npm run dev` (`node --watch`), `start`, `migrate`, `seed`

## Frontend — `frontend/`

| Library | Version | Purpose |
| ------- | ------- | ------- |
| react / react-dom | ^18.3.1 | UI |
| vite | ^5.4.8 | Dev server + build |
| @vitejs/plugin-react | ^4.3.2 | JSX fast refresh |
| tailwindcss | ^3.4.13 | Styling |
| axios | ^1.7.7 | API calls (JWT interceptor) |
| recharts | ^2.13.3 | Dashboard charts |
| autoprefixer / postcss | — | Tailwind build pipeline |

## Mobile — `mobile/`

| Library | Version | Purpose |
| ------- | ------- | ------- |
| expo | ~51.0.28 | RN toolchain / SDK |
| react-native | 0.74.5 | UI |
| @react-navigation/native | ^6.1.18 | Navigation core |
| @react-navigation/native-stack | ^6.10.1 | Stack navigator |
| @react-navigation/bottom-tabs | ^6.6.1 | Tab navigator (Home / Appointments / Profile) |
| @react-native-async-storage/async-storage | 1.23.1 | Token persistence |
| axios | ^1.7.7 | API calls |
| react-native-safe-area-context | 4.10.9 | Safe areas (nav dependency) |
| react-native-screens | 3.31.1 | Native screens (nav dependency) |

## Infrastructure

| Piece | Detail |
| ----- | ------ |
| Database | MySQL 8.4 (Docker image `mysql:8.4`), InnoDB, utf8mb4_unicode_ci |
| Reverse proxy | Nginx 1.27 serves frontend build + proxies `/api/*` → backend |
| phpMyAdmin | `phpmyadmin:5-apache` on port 8080 |
| Orchestration | docker-compose |

## Data flow conventions

- Auth: `Authorization: Bearer <JWT>` header.
- Validation: zod schemas parsed at the controller boundary.
- Money: `DECIMAL(12,2)` in DB, formatted `₱` on the frontend.
- Transactions: explicit `getConnection()` + `beginTransaction`/`commit`/`rollback` for multi-write operations (sales, appointment creation, stock adjust).

---
