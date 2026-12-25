-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "price_snapshot_json" TEXT;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "price_snapshot_json" TEXT;

-- Rollback (reversible):
-- ALTER TABLE "CartItem" DROP COLUMN IF EXISTS "price_snapshot_json";
-- ALTER TABLE "OrderItem" DROP COLUMN IF EXISTS "price_snapshot_json";
