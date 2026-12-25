-- AlterTable
ALTER TABLE "Cart" ADD COLUMN "mergedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN "color" TEXT,
ADD COLUMN "compareAtPrice" DOUBLE PRECISION,
ADD COLUMN "customDesignId" TEXT,
ADD COLUMN "customDesignJson" TEXT,
ADD COLUMN "gsm" INTEGER,
ADD COLUMN "imageUrl" TEXT,
ADD COLUMN "isCustom" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "productName" TEXT,
ADD COLUMN "size" TEXT,
ADD COLUMN "slug" TEXT,
ALTER COLUMN "productId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "loginMethod" TEXT;

-- AlterTable
ALTER TABLE "Product" ALTER COLUMN "shippingInfo" SET DEFAULT 'Delivered across India in 7–10 business days.';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "lastLoginAt" TIMESTAMP(3),
ADD COLUMN "lastLoginMethod" TEXT;

-- AlterTable
ALTER TABLE "Wishlist" ADD COLUMN "mergedAt" TIMESTAMP(3);

-- Deduplicate any existing WishlistItem rows before creating unique index
DELETE FROM "WishlistItem" a
USING "WishlistItem" b
WHERE a."id" > b."id"
  AND a."wishlistId" = b."wishlistId"
  AND a."productId" = b."productId";

-- CreateTable
CREATE TABLE "StudioDraft" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "draftKey" TEXT NOT NULL DEFAULT 'active',
    "garmentSlug" TEXT NOT NULL,
    "colorName" TEXT NOT NULL,
    "colorHex" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "designJson" TEXT NOT NULL,
    "previewUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthPromptEvent" (
    "id" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthPromptEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtpChallenge" (
    "id" TEXT NOT NULL,
    "phoneHash" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'guest_checkout',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtpChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudioDraft_userId_draftKey_key" ON "StudioDraft"("userId", "draftKey");

-- CreateIndex
CREATE INDEX "OtpChallenge_phoneHash_purpose_idx" ON "OtpChallenge"("phoneHash", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "WishlistItem_wishlistId_productId_key" ON "WishlistItem"("wishlistId", "productId");

-- AddForeignKey
ALTER TABLE "StudioDraft" ADD CONSTRAINT "StudioDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
