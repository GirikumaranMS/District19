# DISTRICT19 — Database Schema & Security Design

## PostgreSQL Conventions
- **Primary keys:** `UUID` (`gen_random_uuid()` via `pgcrypto`).
- **Financial columns:** Exact `NUMERIC(12,2)` (INR `₹`) — floating-point types are prohibited.
- **Auditability:** `created_at` and `updated_at` timestamps with automatic `set_updated_at()` triggers on mutable tables.
- **Append-only ledgers:** `inventory_movements`, `material_movements`, `production_job_events`, `payment_webhook_events`, `audit_logs`.

## Migration Sequence (`database/migrations/`)
1. `001_core_auth_profiles.sql` — Extensions, `set_updated_at()`, `d19_current_user_id()`, `d19_has_role()`, `profiles`, `addresses`.
2. `002_catalog_variants.sql` — `categories`, `products`, `product_variants`, `product_images`.
3. `003_inventory_manufacturing.sql` — `inventory`, `inventory_movements`, `materials`, `material_movements`, `finished_goods`.
4. `004_designs_commerce.sql` — `designs`, `design_versions`, `coupons`, `orders` (`order_number_seq`), `order_items`, `coupon_redemptions`, `payments`, `payment_webhook_events`, `stock_reservations`.
5. `005_production_shipping_audit.sql` — `production_jobs` (`production_job_seq`), `production_job_events`, `production_materials`, `shipments`, `reviews`, `audit_logs`, `notifications`.
6. `006_rls_storage_rpc.sql` — Self-role-escalation guard trigger, RLS policies across all 27 tables, private Supabase storage buckets (`customer-uploads`, `production-exports`), atomic `d19_reserve_order_stock`, and idempotent `d19_confirm_paid_order`.
