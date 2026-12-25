-- Rollback for 20261218123500_add_price_history
ALTER TABLE "price_history" DROP CONSTRAINT IF EXISTS "price_history_product_id_fkey";
DROP INDEX IF EXISTS "price_history_product_id_effective_from_idx";
DROP TABLE IF EXISTS "price_history";
