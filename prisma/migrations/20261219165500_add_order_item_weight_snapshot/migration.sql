-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "garment_slug" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN     "weight_label" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN     "weight_delta" INTEGER;

-- Rollback (reversible):
-- ALTER TABLE "OrderItem" DROP COLUMN IF EXISTS "weight_delta";
-- ALTER TABLE "OrderItem" DROP COLUMN IF EXISTS "weight_label";
-- ALTER TABLE "OrderItem" DROP COLUMN IF EXISTS "garment_slug";
