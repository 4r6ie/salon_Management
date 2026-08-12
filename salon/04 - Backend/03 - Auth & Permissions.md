# Auth & Permissions

## How authentication works

1. **Login / register** → controller issues a **JWT** signed with `JWT_SECRET`, `expiresIn: '7d'`.
2. Token payload: `{ id, role, email }`.
3. Client stores token (localStorage in web, AsyncStorage in mobile) and sends `Authorization: Bearer <token>`.
4. `middleware/auth.js` `authenticate` verifies and attaches `req.user = { id, role, email }`.
5. `authorize(...roles)` checks `req.user.role`.

```js
// middleware/auth.js (logic)
export function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try { req.user = jwt.verify(token, env.jwtSecret); next(); }
  catch { res.status(401).json({ message: 'Invalid or expired token' }); }
}
export const authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Insufficient permissions' });
```

## Roles

| Role | Capabilities today |
| ---- | ------------------ |
| ADMIN | Everything: all CRUD, sales, inventory, reports |
| MANAGER | STAFF-level access plus web dashboard login; same admin-write routes as STAFF (staff-like user, stored in `staff` table) |
| STAFF | Customers/products/sales/inventory/payments/reports/appointments, web dashboard login — but **NOT** the admin-write routes (create/update/delete resources) |
| CUSTOMER | Own profile (`/auth/me`), own appointments (list/create/status), public catalog |

## Route → access matrix

| Router | GET list/detail | POST | PATCH | DELETE |
| ------ | --------------- | ---- | ----- | ------ |
| services, staff | public | ADMIN | ADMIN | ADMIN |
| customers, products | ADMIN/STAFF/MANAGER | ADMIN | ADMIN | ADMIN |
| appointments | any auth | any auth | any auth (`/:id/status`) | — |
| sales | ADMIN/STAFF/MANAGER | ADMIN/STAFF/MANAGER | — | — |
| inventory | ADMIN/STAFF/MANAGER | — (`/adjust` ADMIN/STAFF/MANAGER) | — | — |
| payments | ADMIN/STAFF/MANAGER | — | — | — |
| reports | ADMIN/STAFF/MANAGER | — | — | — |
| auth | public (register/login) | — | me: any auth | — |

## ⚠️ Known permission problems

1. ~~**Customers can set their own appointment to any status**~~ ✅ **FIXED (Phase 0).** `updateStatus` now returns 403 for any non-`CANCELLED` status from a CUSTOMER.
   - Location: `backend/controllers/appointmentController.js` `updateStatus`.
2. ~~**STAFF cannot log into the web dashboard**~~ ✅ **FIXED (Phase 1).** `Login.jsx` allows ADMIN/STAFF/MANAGER.
3. JWT carries no expiry check on the client; if expired, API returns 401 and the web app just shows the error (no auto-redirect to login).
4. **No rate limiting** on `/auth/login` → brute-force risk (nice-to-have: `express-rate-limit`).

## Token lifecycle notes

- Logout is purely client-side (delete token) — server keeps no session.
- If a user is deactivated (`is_active = FALSE`) after login, their old JWT still works until expiry (7 days). No token-revocation mechanism.

## Continue reading

- [[02 - API Reference]]
- [[08 - Project Status]]
