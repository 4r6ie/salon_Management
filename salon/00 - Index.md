# 🏛️ Salon Management System — Documentation Vault

> Live documentation for the **Salon Management and Appointment System**.
> This vault is the single source of truth for understanding and finishing the project.

**Project root:** `C:\Users\Argie Cabudbud\SalonManagementSystem`

---

## 📂 How this vault is organized

| Folder | What it covers |
| ------ | -------------- |
| [[01 - Overview]] | What the system is, goals, tech stack |
| [[02 - Architecture]] | How all the pieces connect and data flows |
| [[03 - Database]] | Full schema, tables, relationships, seed data |
| [[04 - Backend]] | Express API structure, every endpoint, auth model |
| [[05 - Frontend]] | React admin dashboard structure & pages |
| [[06 - Mobile]] | Expo customer app structure & flows |
| [[07 - Deployment]] | Docker / Laragon / local setup & deployment |
| [[08 - Project Status]] | **Current status, confirmed bugs, what's missing** |
| [[09 - Roadmap]] | Prioritized task list to finish the project |
| [[10 - Troubleshooting]] | Common errors and how to fix them |

---

## 🚦 Read this first

1. **[[01 - Project Overview]]** — what the system does
2. **[[02 - Architecture]]** — how it fits together
3. **[[08 - Project Status]]** — the confirmed bugs you should fix first
4. **[[09 - Roadmap]]** — the plan to finish

---

## 🐛 Quick status snapshot

- ✅ **Phase 0 bugs FIXED (2026-08-12):** reports dashboard (500), appointment timezone (8h off), customer endpoint crash, customer status escalation, + schema migration bug. All verified against the live stack.
- 🚧 Remaining work = feature gaps (staff/customer management, editable admin pages, mobile date picker, etc.) — see [[09 - Roadmap]].

*Details in [[08 - Project Status]].*

---

## 🧭 Repo layout

```text
SalonManagementSystem/
├── backend/        Express + MySQL REST API (Node.js)
├── frontend/       React + Tailwind admin dashboard (Vite)
├── mobile/         Expo React Native customer app
├── docker-compose.yml
├── .env / .env.example
└── salon/          ← you are here (Obsidian vault)
```

---

## 🔗 Useful links

- [[01 - Project Overview]]
- [[03 - Database|Database Schema]]
- [[04 - Backend|Backend API Reference]]
- [[07 - Deployment|Setup & Deployment]]
