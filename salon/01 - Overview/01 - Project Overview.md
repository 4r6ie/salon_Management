# Project Overview

> **Salon Management and Appointment System** — a full-stack salon platform with 3 apps.

## 🎯 What the system does

1. **Customers** (mobile app) browse services, pick staff + date + time, and book appointments.
2. **Admin/Staff** (web dashboard) manage services, products, appointments, sales, inventory, payments, and view reports.
3. **Backend API** connects both apps to a MySQL database.

## 🏗️ The three parts

```mermaid
flowchart LR
    M[Mobile App<br/>Expo / React Native] -->|HTTP JSON| B[Backend API<br/>Express / MySQL]
    F[Admin Dashboard<br/>React / Vite] -->|HTTP JSON| B
    B --> D[(MySQL 8<br/>salon_management)]
    N[Nginx] --> F
```

| Part | Folder | Stack | Who uses it |
| ---- | ------ | ----- | ----------- |
| Backend | `backend/` | Node.js (ESM), Express 4, mysql2, JWT, zod, bcrypt | both apps |
| Frontend | `frontend/` | React 18, Vite, Tailwind, Recharts, axios | salon admin/staff |
| Mobile | `mobile/` | Expo (React Native 0.74), React Navigation, axios | salon customers |

## ✅ Features implemented

- **Auth:** register (customer), login (all roles), JWT (7-day), `GET/PATCH /auth/me`
- **Appointments:** create (with staff capability + overlap check, transactional), availability slots, list (role-scoped), status updates
- **Catalog:** services and staff (public list for mobile), products
- **Sales:** create sale with service/product items, discount, payment, product stock deduction + inventory history (all in one transaction)
- **Inventory:** list history + stock adjustment (`/inventory/adjust`)
- **Payments:** list (auto-created with each sale)
- **Reports:** dashboard KPIs + charts (✅ fixed in Phase 0 — previously returned 500)
- **Docker:** MySQL + phpMyAdmin + backend + Nginx serving the built frontend

## ❌ Not yet implemented (major)

- Creating/editing **customers & staff** users (no user-management API/UI)
- **staff_services** assignment API (which staff can do which service)
- Full CRUD in admin: appointments, sales, inventory, payments (read-only today)
- Mobile **date picker**, cancellation, reschedule, profile editing
- Password reset / email
- Tests, lint, rate limiting

## 🧑‍💻 Seed accounts (dev only, password = `password`)

| Email | Role |
| ----- | ---- |
| `admin@salon.local` | ADMIN |
| `mia.santos@salon.local` | STAFF |
| `ava.reyes@salon.local` | STAFF |
| `jamie.cruz@example.com` | CUSTOMER |

> ⚠️ Password hashes are bcrypt and cannot be reversed. Change these before production.

## 📚 Continue reading

- [[02 - Tech Stack]]
- [[02 - Architecture]]
- [[08 - Project Status]]
- [[09 - Roadmap]]
