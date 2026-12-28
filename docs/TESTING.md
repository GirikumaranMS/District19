# DISTRICT19 — Testing & Verification Guide

## 1. Backend Test Suite (`server/`)
Run inside `server/`:
```bash
npm run typecheck
npm test
npm run build
```
Covers:
- `tests/health.test.ts` — Health probe, OpenAPI docs, security headers, 404/error envelope
- `tests/auth.test.ts` — Bearer verification, ownership checks, role guards, address CRUD
- `tests/products.test.ts` — Catalog filtering, admin-only publish/variant mutations
- `tests/designs.test.ts` — SVG XSS/entity sanitization, Sharp PNG magic-byte verification, versioned design isolation, separate production PNG export
- `tests/orders.test.ts` — Authoritative INR pricing, coupon evaluation, over-stock rejection, order cancellation stock release
- `tests/payments.test.ts` — Razorpay order init, HMAC-SHA256 signature verification, webhook deduplication (`x-razorpay-event-id`), admin-only refunds
- `tests/operations.test.ts` — Role RBAC across staff roles, production job state-machine transitions, manual/Shiprocket shipment dispatch
- `tests/email.test.ts` — Transactional order/dispatch HTML email rendering & delivery provider

## 2. Frontend Test Suite (`client/`)
Run inside `client/`:
```bash
npm run typecheck
npm test
npm run build
```
Covers:
- `src/editor/__tests__/print-area.test.ts` — Printable area clamping, DPI resolution checks, lightweight undo/redo image reference deduplication
- `tests/e2e-storefront.spec.ts` — Playwright route smoke specification for storefront, studio, and bag routes

## 3. PostgreSQL Schema & RLS Verification (`database/`)
Apply migrations `001` through `006`, seed `database/seeds/seed.sql`, and execute `database/tests/schema-and-rls.sql` via `psql` to confirm idempotency, anti-self-role escalation, webhook deduplication, and `FOR UPDATE` stock reservation locking.
