# How a Request Flows

Two worked examples that show the full path through the system.

## Example 1: Customer books an appointment (mobile)

```mermaid
sequenceDiagram
    participant M as Mobile (BookingScreens.js)
    participant A as API (Express)
    participant C as appointmentController.js
    participant D as MySQL

    M->>A: GET /api/services (public)
    M->>A: GET /api/staff (public)
    M->>A: GET /api/appointments/availability?staffId&serviceId&date
    A->>C: available()
    C->>D: fetch service duration + staff capability
    C->>D: fetch busy appointments for that staff/date
    C-->>M: { durationMinutes, slots: ["09:00", ...] }
    M->>A: POST /api/appointments {staffId, serviceId, startsAt}  (Bearer JWT)
    A->>C: create()
    C->>D: begin transaction
    C->>D: SELECT service (price, duration) FOR... locked
    C->>D: verify staff_services capability + is_bookable
    C->>D: overlap check (starts_at < ? AND ends_at > ?) FOR UPDATE
    C->>D: INSERT appointment (status PENDING, quoted_price = service.price)
    C->>D: commit
    C-->>M: 201 { id, appointmentNumber }
```

### Where the pieces are

| Step                 | File                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| Services list screen | `mobile/screens/BookingScreens.js` → `Services()`                                                     |
| Staff list           | `mobile/screens/BookingScreens.js` → `SelectStaff()`                                                  |
| Availability call    | `mobile/screens/BookingScreens.js` → `SelectTime()` calls `GET /appointments/availability`            |
| Confirm + book       | `mobile/screens/BookingScreens.js` → `Confirm()` calls `POST /appointments`                           |
| Slot generation      | `backend/controllers/appointmentController.js:36` `available()` — hardcoded 09:00–18:00, 30-min steps |
| Transactional create | `backend/controllers/appointmentController.js:105` `create()`                                         |

## Example 2: Staff records a sale (web dashboard)

```mermaid
sequenceDiagram
    participant F as Admin (Dashboard)
    participant A as API
    participant C as salesController.js
    participant D as MySQL

    F->>A: POST /api/sales (Bearer JWT)
    A->>C: create()
    C->>D: begin transaction
    loop each item
        C->>D: SELECT product/service ... FOR UPDATE
        C->>D: check stock >= quantity
    end
    C->>D: compute subtotal - discount
    C->>D: INSERT sales (status COMPLETED)
    loop each item
        C->>D: INSERT sale_items
        C->>D: if PRODUCT: UPDATE products SET stock_quantity = stock - qty
        C->>D: INSERT inventory_transactions (type SALE)
    end
    C->>D: INSERT payments (PAID)
    C->>D: commit
    C-->>F: 201 { id, saleNumber, totalAmount }
```

### Key rules enforced in the transaction

1. Product stock is checked **and decremented atomically** (`FOR UPDATE`).
2. Inventory history row is always written with every product sale.
3. A payment row is auto-created with status `PAID`.
4. Discount cannot exceed subtotal; item discount cannot exceed item price.
5. `sale_items` enforces via CHECK: SERVICE items have `service_id` set; PRODUCT items have `product_id` set.

| Where | File |
| ----- | ---- |
| Sale creation | `backend/controllers/salesController.js:73` `create()` |
| Sale schema (zod) | `backend/controllers/salesController.js:4` |

## Error handling path

- Any controller that `throw`s → Express `errorHandler` (`backend/middleware/errors.js`).
- `ZodError` → `422 { message, errors }`.
- `ER_DUP_ENTRY` → `409`.
- Errors with `{ status, expose:true }` → that status + message.
- Anything else → `500 { message: "Internal server error" }` (details only in console log).

## Continue reading

- [[01 - System Architecture]]
- [[04 - Backend|Backend API Reference]]
