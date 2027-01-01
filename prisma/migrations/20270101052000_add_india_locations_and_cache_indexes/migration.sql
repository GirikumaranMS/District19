-- AlterTable
ALTER TABLE "Address" ADD COLUMN "district" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "shipping_base_charge" DOUBLE PRECISION,
ADD COLUMN "shipping_city" TEXT,
ADD COLUMN "shipping_district" TEXT,
ADD COLUMN "shipping_free_min_order" DOUBLE PRECISION,
ADD COLUMN "shipping_pincode" TEXT,
ADD COLUMN "shipping_rule_source" TEXT,
ADD COLUMN "shipping_state" TEXT;

-- CreateTable
CREATE TABLE "india_states" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "lgd_code" TEXT,
    "type" TEXT NOT NULL DEFAULT 'STATE',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "serviceable" BOOLEAN,
    "shipping_charge" DOUBLE PRECISION,
    "free_shipping_min_order" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "india_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "india_districts" (
    "id" TEXT NOT NULL,
    "state_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "lgd_code" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "serviceable" BOOLEAN,
    "shipping_charge" DOUBLE PRECISION,
    "free_shipping_min_order" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "india_districts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "india_cities" (
    "id" TEXT NOT NULL,
    "state_id" TEXT NOT NULL,
    "district_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "is_major_city" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "india_cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "india_pincodes" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "primary_state_id" TEXT NOT NULL,
    "primary_district_id" TEXT NOT NULL,
    "primary_city_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "serviceable" BOOLEAN,
    "shipping_charge" DOUBLE PRECISION,
    "free_shipping_min_order" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "india_pincodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "india_pincode_localities" (
    "id" TEXT NOT NULL,
    "pincode_id" TEXT NOT NULL,
    "state_id" TEXT NOT NULL,
    "district_id" TEXT NOT NULL,
    "city_id" TEXT NOT NULL,

    CONSTRAINT "india_pincode_localities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "india_states_name_key" ON "india_states"("name");
CREATE UNIQUE INDEX "india_states_slug_key" ON "india_states"("slug");
CREATE UNIQUE INDEX "india_states_lgd_code_key" ON "india_states"("lgd_code");
CREATE INDEX "india_states_is_active_name_idx" ON "india_states"("is_active", "name");

CREATE INDEX "india_districts_state_id_is_active_name_idx" ON "india_districts"("state_id", "is_active", "name");
CREATE INDEX "india_districts_lgd_code_idx" ON "india_districts"("lgd_code");
CREATE UNIQUE INDEX "india_districts_state_id_slug_key" ON "india_districts"("state_id", "slug");

CREATE INDEX "india_cities_state_id_district_id_is_active_idx" ON "india_cities"("state_id", "district_id", "is_active");
CREATE INDEX "india_cities_name_idx" ON "india_cities"("name");
CREATE UNIQUE INDEX "india_cities_district_id_slug_key" ON "india_cities"("district_id", "slug");

CREATE UNIQUE INDEX "india_pincodes_code_key" ON "india_pincodes"("code");
CREATE INDEX "india_pincodes_primary_state_id_primary_district_id_idx" ON "india_pincodes"("primary_state_id", "primary_district_id");
CREATE INDEX "india_pincodes_is_active_idx" ON "india_pincodes"("is_active");

CREATE INDEX "india_pincode_localities_city_id_idx" ON "india_pincode_localities"("city_id");
CREATE INDEX "india_pincode_localities_district_id_idx" ON "india_pincode_localities"("district_id");
CREATE INDEX "india_pincode_localities_state_id_idx" ON "india_pincode_localities"("state_id");
CREATE UNIQUE INDEX "india_pincode_localities_pincode_id_district_id_city_id_key" ON "india_pincode_localities"("pincode_id", "district_id", "city_id");

CREATE INDEX "Category_sortOrder_idx" ON "Category"("sortOrder");
CREATE INDEX "Collection_sortOrder_idx" ON "Collection"("sortOrder");
CREATE INDEX "Product_isPublished_isFeatured_createdAt_idx" ON "Product"("isPublished", "isFeatured", "createdAt");
CREATE INDEX "Product_isPublished_isBestSeller_createdAt_idx" ON "Product"("isPublished", "isBestSeller", "createdAt");
CREATE INDEX "Product_isPublished_price_idx" ON "Product"("isPublished", "price");
CREATE INDEX "Product_isPublished_categoryId_createdAt_idx" ON "Product"("isPublished", "categoryId", "createdAt");
CREATE INDEX "Product_isPublished_collectionId_createdAt_idx" ON "Product"("isPublished", "collectionId", "createdAt");
CREATE INDEX "ProductImage_productId_sortOrder_idx" ON "ProductImage"("productId", "sortOrder");
CREATE INDEX "ProductVariant_productId_isActive_stock_idx" ON "ProductVariant"("productId", "isActive", "stock");

-- AddForeignKey
ALTER TABLE "india_districts" ADD CONSTRAINT "india_districts_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "india_states"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "india_cities" ADD CONSTRAINT "india_cities_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "india_states"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "india_cities" ADD CONSTRAINT "india_cities_district_id_fkey" FOREIGN KEY ("district_id") REFERENCES "india_districts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "india_pincodes" ADD CONSTRAINT "india_pincodes_primary_state_id_fkey" FOREIGN KEY ("primary_state_id") REFERENCES "india_states"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "india_pincodes" ADD CONSTRAINT "india_pincodes_primary_district_id_fkey" FOREIGN KEY ("primary_district_id") REFERENCES "india_districts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "india_pincodes" ADD CONSTRAINT "india_pincodes_primary_city_id_fkey" FOREIGN KEY ("primary_city_id") REFERENCES "india_cities"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "india_pincode_localities" ADD CONSTRAINT "india_pincode_localities_pincode_id_fkey" FOREIGN KEY ("pincode_id") REFERENCES "india_pincodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "india_pincode_localities" ADD CONSTRAINT "india_pincode_localities_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "india_states"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "india_pincode_localities" ADD CONSTRAINT "india_pincode_localities_district_id_fkey" FOREIGN KEY ("district_id") REFERENCES "india_districts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "india_pincode_localities" ADD CONSTRAINT "india_pincode_localities_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "india_cities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
