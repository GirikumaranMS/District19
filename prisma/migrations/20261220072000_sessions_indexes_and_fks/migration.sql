-- Safe cleanup of any pre-existing non-matching foreign keys before applying constraints
UPDATE "OrderItem"
SET "productId" = NULL
WHERE "productId" IS NOT NULL
  AND "productId" NOT IN (SELECT "id" FROM "Product");

UPDATE "StockMovement"
SET "userId" = NULL
WHERE "userId" IS NOT NULL
  AND "userId" NOT IN (SELECT "id" FROM "User");

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "jti" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "login_method" TEXT NOT NULL DEFAULT 'password',
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sessions_jti_key" ON "sessions"("jti");
CREATE INDEX "sessions_user_id_revoked_at_idx" ON "sessions"("user_id", "revoked_at");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");
CREATE INDEX "Address_userId_idx" ON "Address"("userId");
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "CartItem_cartId_idx" ON "CartItem"("cartId");
CREATE INDEX "CartItem_productId_idx" ON "CartItem"("productId");
CREATE INDEX "CouponUsage_couponId_userId_idx" ON "CouponUsage"("couponId", "userId");
CREATE INDEX "CouponUsage_orderId_idx" ON "CouponUsage"("orderId");
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");
CREATE INDEX "Order_guestEmail_idx" ON "Order"("guestEmail");
CREATE INDEX "Order_guestPhone_idx" ON "Order"("guestPhone");
CREATE INDEX "Order_status_createdAt_idx" ON "Order"("status", "createdAt");
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");
CREATE INDEX "OrderItem_productId_idx" ON "OrderItem"("productId");
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");
CREATE INDEX "Product_collectionId_idx" ON "Product"("collectionId");
CREATE INDEX "Product_isPublished_createdAt_idx" ON "Product"("isPublished", "createdAt");
CREATE INDEX "ProductVariant_productId_isActive_idx" ON "ProductVariant"("productId", "isActive");
CREATE INDEX "ProductVariant_stock_idx" ON "ProductVariant"("stock");
CREATE INDEX "RateLimitAttempt_lockedUntil_idx" ON "RateLimitAttempt"("lockedUntil");
CREATE INDEX "RateLimitAttempt_firstAttemptAt_idx" ON "RateLimitAttempt"("firstAttemptAt");
CREATE INDEX "Review_productId_isApproved_idx" ON "Review"("productId", "isApproved");
CREATE INDEX "StockMovement_itemId_createdAt_idx" ON "StockMovement"("itemId", "createdAt");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Reversible down SQL (run after backing up database if rolling back):
-- ALTER TABLE "OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_productId_fkey";
-- ALTER TABLE "StockMovement" DROP CONSTRAINT IF EXISTS "StockMovement_userId_fkey";
-- ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_user_id_fkey";
-- DROP TABLE IF EXISTS "sessions";
-- DROP INDEX IF EXISTS "Address_userId_idx", "AuditLog_entity_entityId_idx", "AuditLog_actorId_createdAt_idx",
--   "CartItem_cartId_idx", "CartItem_productId_idx", "CouponUsage_couponId_userId_idx", "CouponUsage_orderId_idx",
--   "Notification_userId_isRead_idx", "Order_userId_createdAt_idx", "Order_guestEmail_idx", "Order_guestPhone_idx",
--   "Order_status_createdAt_idx", "OrderItem_orderId_idx", "OrderItem_productId_idx", "Product_categoryId_idx",
--   "Product_collectionId_idx", "Product_isPublished_createdAt_idx", "ProductVariant_productId_isActive_idx",
--   "ProductVariant_stock_idx", "RateLimitAttempt_lockedUntil_idx", "RateLimitAttempt_firstAttemptAt_idx",
--   "Review_productId_isApproved_idx", "StockMovement_itemId_createdAt_idx";
