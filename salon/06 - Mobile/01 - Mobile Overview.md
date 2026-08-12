# Mobile App (Customer)

> Expo / React Native 0.74. Run: `npm run start`. Read the API URL note below first.

## Entry points

| File | Role |
| ---- | ---- |
| `App.js` | Navigation tree (auth stack ↔ main tabs + booking stack) |
| `context/AuthContext.js` | Token persistence (AsyncStorage) + user state |
| `services/api.js` | axios instance + `setToken()` |
| `components/UI.js` | Shared `Button`, `Field`, `Card`, `styles` |
| `screens/AuthScreens.js` | Splash, Login, Register, Forgot Password |
| `screens/BookingScreens.js` | Services → Service Details → Select Staff → Select Date → Select Time → Confirm |
| `screens/MainScreens.js` | Home, Appointments, Profile, Simple (placeholder) |

## ⚠️ IMPORTANT — API URL

```js
// mobile/services/api.js:3
export const API_URL = 'http://192.168.254.158:5000/api';
```
- Must be your **PC's LAN IPv4** (find with `ipconfig`).
- Phone + PC must be on the same Wi-Fi.
- Android emulator: use `http://10.0.2.2:5000/api`.
- iOS simulator: `http://localhost:5000/api` works.

## Navigation tree

```text
(no user)                  (user)
├─ Login                 ├─ Tabs
├─ Register              │   ├─ Home
└─ Forgot Password       │   ├─ My Appointments
                         │   └─ Profile
                         └─ Stack screens
                             ├─ Services
                             ├─ Service Details
                             ├─ Select Staff
                             ├─ Select Date
                             ├─ Select Time
                             ├─ Booking Confirmation
                             └─ Appointment Details / History /
                                Notifications / Edit Profile / Settings
                                (all = Simple placeholder)
```

## Booking flow walkthrough

1. **Home** (`MainScreens.js:23`) → "Book an appointment" → **Services**.
2. **Services** (`BookingScreens.js:21`) → `GET /services` (public).
3. **Service Details** → shows name/desc/price/duration → **Select Staff**.
4. **Select Staff** (`BookingScreens.js:96`) → `GET /staff` (public). ⚠️ Shows ALL staff, no `staff_services` filtering — picking the wrong staff fails later at Confirm.
5. **Select Date** (`BookingScreens.js:145`) → **no date picker, today only** (`new Date().toISOString().slice(0,10)`).
6. **Select Time** (`BookingScreens.js:179`) → `GET /appointments/availability?staffId&serviceId&date` → grid of slot chips.
7. **Confirm** (`BookingScreens.js:243`) → `POST /appointments` with `startsAt: "${date}T${time}:00"` (local Manila time, no `Z` — fixed in Phase 0).

## Auth flow

- `AuthContext.signIn(payload, path='login')` → `POST /auth/<path>` → store token → `setUser(data.user)`.
- Register screen calls `signIn(form, 'register')` (register already returns a token).
- On app start: read AsyncStorage token → if present, `GET /auth/me` to restore session; on failure, clear token.

## Known gaps / placeholders

| Screen | Status |
| ------ | ------ |
| Forgot Password | Stub — shows "backend email service in production"; no real flow, no API |
| Edit Profile / Settings / Notifications | `Simple` placeholder |
| Appointment Details / History | `Simple` placeholder |
| Cancel/reschedule appointment | Not available (API supports status change) |
| Appointments list refresh | Loads once on mount; **doesn't refresh** after booking or on tab focus |
| Date selection | Today only |

## Continue reading

- [[08 - Project Status]]
- [[02 - API Reference]]
- [[09 - Roadmap]]
