# DISTRICT19 — Razorpay Payment & Order Lifecycle Flow

1. **Authoritative Quote (`POST /api/v1/orders/quote`)**: Server looks up product base prices, variant overrides, custom print surface surcharges (`back: +₹250`, `left_sleeve: +₹150`, `right_sleeve: +₹150`), validates coupons, applies 5% GST and shipping (`₹0` on `₹1,999+`, else `₹99`). Client totals are never accepted.
2. **Order Creation & Stock Lock (`POST /api/v1/orders`)**: Creates `orders` (`PENDING_PAYMENT`) and `order_items` snapshots, then calls `d19_reserve_order_stock` (`FOR UPDATE` row locking on `inventory`) so overselling cannot happen under concurrent checkouts.
3. **Razorpay Order Init (`POST /api/v1/payments/create-order`)**: Creates an INR Razorpay order in integer paise and records a `payments` row (`CREATED`).
4. **Checkout Verify & Webhook Idempotency**:
   - Browser callback calls `POST /api/v1/payments/verify` where `verifyCheckoutSignature` checks `HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id)` via `crypto.timingSafeEqual`.
   - Webhook `POST /api/v1/payments/webhook` validates `x-razorpay-signature` against raw request bytes (`req.rawBody`) and executes `d19_confirm_paid_order(order_id, razorpay_payment_id, event_id)`.
   - Duplicate webhook deliveries are safely deduplicated by `payment_webhook_events.event_id` unique constraint and `payment_status = 'PAID'` check, ensuring `production_jobs` are never duplicated.
5. **Cancellation & Refunds**:
   - Pending or pre-production cancellation releases active `stock_reservations` and writes `inventory_movements` (`RELEASE`).
   - Refunds (`POST /api/v1/payments/:orderId/refund`) require `admin` or `order_staff` role, invoke Razorpay Refund API, update `payments` + `orders`, and insert an immutable `audit_logs` entry.
