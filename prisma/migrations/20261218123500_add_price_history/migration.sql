-- CreateTable
CREATE TABLE "price_history" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_history_product_id_effective_from_idx" ON "price_history"("product_id", "effective_from");

-- AddForeignKey
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill current product prices
INSERT INTO "price_history" ("id", "product_id", "price", "effective_from")
SELECT
    'ph_backfill_' || substr(md5(p."id" || ':' || p."price"::text), 1, 16),
    p."id",
    p."price",
    COALESCE(p."createdAt", CURRENT_TIMESTAMP)
FROM "Product" p
WHERE p."price" > 0;
