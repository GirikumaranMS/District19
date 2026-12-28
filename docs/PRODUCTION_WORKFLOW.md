# DISTRICT19 — In-House Manufacturing & Fulfillment Workflow

1. **Auto-Creation on Payment**: `d19_confirm_paid_order` creates one `production_jobs` row per `order_items` row (`DESIGN_REVIEW` for `CUSTOM` items, `STOCK_RESERVED` for `READY_MADE`).
2. **Stage Machine (`ALLOWED_JOB_TRANSITIONS`)**:
   - `PENDING` / `DESIGN_REVIEW` / `STOCK_RESERVED` → `ALLOCATED`
   - `ALLOCATED` → `PRINTING` (or `PACKING` for ready-made stock)
   - `PRINTING` → `QUALITY_CHECK` (records `started_at`)
   - `QUALITY_CHECK` → `APPROVED` or `REPRINT_REQUIRED` → `PRINTING`
   - `APPROVED` → `PACKING` → `DISPATCHED` → `DELIVERED` (records `completed_at`)
3. **Immutable History**: Every transition inserts a row into `production_job_events` with `from_status`, `to_status`, `quality_status`, `notes`, and `actor_id`.
4. **Shipping Layer**: Dispatches default to `MANUAL` courier tracking (`carrierName`, `trackingNumber`, `trackingUrl`), while `UnifiedShippingAdapter` supports toggling `SHIPROCKET` once `SHIPROCKET_EMAIL` and `SHIPROCKET_PASSWORD` are configured.
