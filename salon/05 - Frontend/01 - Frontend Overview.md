# Frontend (Admin Dashboard)

> React 18 + Vite + Tailwind + Recharts + axios. Run: `npm run dev` (dev) or `npm run build` (prod).

## Entry points

| File | Role |
| ---- | ---- |
| `index.html` + `src/main.jsx` | app bootstrap |
| `src/App.jsx` | **Root state machine**: token presence → Login/Register or Layout+page |
| `src/services/api.js` | axios instance, `baseURL = VITE_API_URL || '/api'`, JWT interceptor |

## App.jsx flow (simplified)

```text
no token? ──> Login (or Register) ──> store token ──┐
                                                   ▼
                                 <Layout> sidebar nav + header
                                  │
                                  ├─ Dashboard / Reports ──> <Dashboard/>
                                  └─ other pages ──────────> <Resource page={...}/>
```

- Page list from `Layout.jsx`: Dashboard, Appointments, Customers, Staff, Services, Products, Inventory, Sales, Payments, Reports, Settings.
- **App.jsx maps "Reports" to the same `<Dashboard/>` component** (Reports ≠ separate page today).

## Pages

### Login (`pages/Login.jsx`)
- Pre-filled `admin@salon.local` / `password`.
- **Rejects any role that isn't ADMIN** (`throw Error('Administrator access required')`) → STAFF/CUSTOMER can't enter.

### Register (`pages/Register.jsx`)
- Customer self-registration (POST `/auth/register`), then returns to Login with a success message.

### Dashboard (`pages/Dashboard.jsx`)
- Loads `GET /reports/dashboard`.
- ⚠️ **Catches errors and shows empty data** — so a broken reports API looks like "0 everywhere" instead of an error (this hid Bug 1 — see [[08 - Project Status]]).
- 6 KPI cards + 4 charts (daily sales line, popular services bar, appointment status pie, staff performance bar).
- "+ New appointment" button **does nothing** (no handler).

### Resource (`pages/Resource.jsx`)
- Generic read-only table page used by all other nav items. Loads `GET /<path>`.
- Search filters client-side; columns auto-derived from the first row (id/user_id/avatar/timestamps hidden).
- **Only `Services` and `Products` have edit/create forms** (`forms` map). Everything else (Customers, Staff, Appointments, Inventory, Sales, Payments) is **read-only** — no add/edit/delete/actions.
- No delete button anywhere (backend DELETE exists).
- `Settings` has no API path → renders a static placeholder.

## API base URL decision

```js
// services/api.js
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });
```
- **Docker:** served by Nginx → relative `/api` is proxied to the backend. Works with no `.env`.
- **Local Vite dev (port 5173):** needs `frontend/.env` → `VITE_API_URL=http://localhost:5000/api`, otherwise `/api` hits Vite's own server and 404s.

## Styling / theme

- Tailwind config + `index.css` (base component classes for input/button/table).
- Brand: black `#181817` sidebar, gold accent `#c9a227`, serif headings, stone background `#f7f5f0`.
- No component library — hand-rolled Tailwind.

## 💡 What to add to finish the admin panel

1. Editable forms + actions for **Customers, Staff, Appointments, Sales, Inventory, Payments** (roadmap: [[09 - Roadmap]]).
2. Create appointment form (today the button is dead).
3. STAFF login support.
4. Real Reports page (or fix + reuse).
5. User/profile management (create staff accounts, edit users).
6. Separate the "new record" modal into per-page logic instead of one generic table.

## Continue reading

- [[02 - API Reference]]
- [[09 - Roadmap]]
