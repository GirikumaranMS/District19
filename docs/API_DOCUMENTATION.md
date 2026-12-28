# DISTRICT19 — REST API Documentation (`/api/v1`)

Live OpenAPI 3.1 JSON schema is served at `GET /api/v1/docs.json`.

## Core Envelope
- Success: `{ "success": true, "data": ..., "meta?": ... }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details?": ... } }`

## Implemented Endpoints

### System
- `GET /api/v1/health` — Service readiness, environment, and integration status.
- `GET /api/v1/docs.json` — OpenAPI 3.1 document.

### Auth & Account (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Registers a customer (`role` locked to `customer`).
- `POST /api/v1/auth/login` — Email/password login returning Supabase session + profile.
- `POST /api/v1/auth/logout` — Signs out current session.
- `POST /api/v1/auth/forgot-password` — Sends reset email safely.
- `GET /api/v1/auth/me` *(Auth)* — Returns verified profile & role.
- `PATCH /api/v1/auth/me` *(Auth)* — Updates `fullName`, `phone`, `avatarUrl`.
- `GET / POST / PATCH /:id / DELETE /:id /api/v1/auth/addresses` *(Auth)* — Customer-owned address book.
- `PATCH /api/v1/auth/users/:userId/role` *(Admin only)* — Role assignment with audit log.

### Catalog & Variants (`/api/v1/categories`, `/api/v1/products`, `/api/v1/variants`)
- `GET /api/v1/categories` — Lists active categories.
- `POST /api/v1/categories` *(Admin only)* — Creates a new category.
- `GET /api/v1/products` — Paginated catalog (`page`, `limit`, `search`, `category`, `collection`, `productType`, `size`, `color`, `minPrice`, `maxPrice`, `sort`, `featured`, `isNew`, `bestSeller`). Public requests see only `isPublished = true`.
- `GET /api/v1/products/:slugOrId` — Full product details, variants with live `stockAvailable`, images, and related products.
- `POST /api/v1/products`, `PATCH /api/v1/products/:id`, `PATCH /api/v1/products/:id/publish`, `DELETE /api/v1/products/:id` *(Admin only)*.
- `POST /api/v1/products/:id/variants`, `PATCH /api/v1/variants/:variantId` *(Admin only)*.


### Design Studio (`/api/v1/designs`)
- `POST /api/v1/designs/upload` *(Auth, multipart `file`)* — Validates PNG/JPG magic bytes via Sharp and sanitizes SVG XML before uploading to private `customer-uploads` storage.
- `GET /api/v1/designs` *(Auth)* — Lists non-archived custom designs belonging to the authenticated user.
- `POST /api/v1/designs` *(Auth)* — Creates a design record alongside immutable version `v1`.
- `GET /api/v1/designs/:designId` *(Auth, owner or admin/production_staff)* — Fetches design details and version history.
- `PATCH /api/v1/designs/:designId`, `DELETE /api/v1/designs/:designId` *(Auth, owner or admin)* — Updates metadata or deletes draft.
- `POST /api/v1/designs/:designId/versions` *(Auth, owner or admin)* — Stores an immutable incremented Fabric.js design version (`schema_version`, `canvas_json`, `view_configs`, `asset_refs`, `dpi_warnings`).
- `POST /api/v1/designs/:designId/export` *(Auth, owner or staff)* — Verifies print-ready PNG exports per surface and saves separate high-resolution transparent files in `production-exports`.

### Cart Pricing, Coupons & Orders (`/api/v1/orders`, `/api/v1/coupons`)
- `POST /api/v1/orders/quote` — Authoritative server-side INR quote (`subtotalInr`, `discountInr`, `shippingInr`, `taxInr`, `totalInr`) verifying live stock and coupons.
- `POST /api/v1/coupons/validate` — Evaluates coupon rules without consuming a redemption.
- `GET / POST /api/v1/coupons` *(Admin / Order Staff)* — Manage promo codes.
- `POST /api/v1/orders` *(Auth)* — Creates order & immutable snapshots and invokes `d19_reserve_order_stock`.
- `GET /api/v1/orders`, `GET /api/v1/orders/:orderId` *(Auth)* — Customer sees own orders; staff can pass `scope=all`.
- `POST /api/v1/orders/:orderId/cancel` *(Auth)* — Cancels eligible order and releases reserved inventory.
- `PATCH /api/v1/orders/:orderId/status` *(Admin / Order Staff)* — Updates status with audit logging.

### Razorpay Payments & Webhooks (`/api/v1/payments`)
- `POST /api/v1/payments/create-order` *(Auth)* — Creates Razorpay order in INR paise for payable balance.
- `POST /api/v1/payments/verify` *(Auth)* — Constant-time HMAC-SHA256 verification triggering idempotent `d19_confirm_paid_order`.
- `POST /api/v1/payments/webhook` *(Public HMAC-verified)* — Verifies `x-razorpay-signature` over raw payload bytes and deduplicates `x-razorpay-event-id` via `payment_webhook_events`.
- `POST /api/v1/payments/:orderId/refund` *(Admin / Order Staff)* — Executes Razorpay refund and audits refund details.

### Inventory & Raw Materials (`/api/v1/inventory`, `/api/v1/materials`) *(Staff)*
- `GET /api/v1/inventory`, `GET /api/v1/inventory/:inventoryId/movements` — Blank & variant stock levels plus movement ledger.
- `POST /api/v1/inventory/:inventoryId/adjust` *(Admin / Production Staff)* — Restock, adjustment, or damage write-off preventing `onHand < reserved`.
- `GET / POST /api/v1/materials`, `POST /api/v1/materials/:materialId/adjust` *(Admin / Production Staff)* — DTG inks, films, and packaging supplies.

### Manufacturing Queue (`/api/v1/production`) *(Staff)*
- `GET /api/v1/production/jobs`, `GET /api/v1/production/jobs/:jobId` — Active print jobs with print files, event log, and material usage.
- `PATCH /api/v1/production/jobs/:jobId/transition` *(Admin / Production Staff)* — Enforces valid state transitions (`DESIGN_REVIEW` → `ALLOCATED` → `PRINTING` → `QUALITY_CHECK` → `APPROVED` / `REPRINT_REQUIRED` → `PACKING` → `DISPATCHED` → `DELIVERED`) and syncs parent order status.
- `POST /api/v1/production/jobs/:jobId/materials` *(Admin / Production Staff)* — Deducts consumed materials and records `material_movements`.

### Shipments & Operations Reports (`/api/v1/shipments`, `/api/v1/reports`)
- `GET /api/v1/shipments`, `GET /api/v1/shipments/order/:orderId` — Order fulfillment tracking.
- `POST /api/v1/shipments`, `PATCH /api/v1/shipments/:shipmentId/status` *(Admin / Order Staff)* — Creates MANUAL or SHIPROCKET dispatches and marks delivered orders.
- `GET /api/v1/reports/dashboard`, `GET /api/v1/reports/customers`, `GET /api/v1/reports/audit-logs` — Live revenue KPIs, customer order spend, and admin audit history.

### Notifications (`/api/v1/notifications`)
- `GET /api/v1/notifications` *(Auth)* — Lists recent notifications belonging to the authenticated user.
- `PATCH /api/v1/notifications/:id/read` *(Auth)* — Marks a user-owned notification as read.
