-- Rollback for 20261218101800_add_auth_policy_cart_wishlist_drafts
-- DropForeignKey
ALTER TABLE "StudioDraft" DROP CONSTRAINT IF EXISTS "StudioDraft_userId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "WishlistItem_wishlistId_productId_key";
DROP INDEX IF EXISTS "OtpChallenge_phoneHash_purpose_idx";
DROP INDEX IF EXISTS "StudioDraft_userId_draftKey_key";

-- DropTable
DROP TABLE IF EXISTS "StudioDraft";
DROP TABLE IF EXISTS "AuthPromptEvent";
DROP TABLE IF EXISTS "OtpChallenge";

-- AlterTable
ALTER TABLE "User" DROP COLUMN IF EXISTS "lastLoginAt",
DROP COLUMN IF EXISTS "lastLoginMethod";

-- AlterTable
ALTER TABLE "Cart" DROP COLUMN IF EXISTS "mergedAt";

-- AlterTable
DELETE FROM "CartItem" WHERE "productId" IS NULL;
ALTER TABLE "CartItem" DROP COLUMN IF EXISTS "color",
DROP COLUMN IF EXISTS "compareAtPrice",
DROP COLUMN IF EXISTS "customDesignId",
DROP COLUMN IF EXISTS "customDesignJson",
DROP COLUMN IF EXISTS "gsm",
DROP COLUMN IF EXISTS "imageUrl",
DROP COLUMN IF EXISTS "isCustom",
DROP COLUMN IF EXISTS "productName",
DROP COLUMN IF EXISTS "size",
DROP COLUMN IF EXISTS "slug",
ALTER COLUMN "productId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Wishlist" DROP COLUMN IF EXISTS "mergedAt";

-- AlterTable
ALTER TABLE "Order" DROP COLUMN IF EXISTS "loginMethod";
