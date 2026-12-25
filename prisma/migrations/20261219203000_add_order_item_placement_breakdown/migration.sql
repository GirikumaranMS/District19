-- Forward migration: persist immutable placement breakdown JSON (id, key, label, amount, artworkUrl) per OrderItem.
-- NOTE: Back up the database before applying in production.
-- Reversible down SQL: ALTER TABLE "OrderItem" DROP COLUMN IF EXISTS "placement_breakdown_json";

ALTER TABLE "OrderItem" ADD COLUMN "placement_breakdown_json" TEXT;
