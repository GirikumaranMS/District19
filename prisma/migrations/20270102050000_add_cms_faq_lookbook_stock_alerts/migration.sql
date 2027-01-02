-- Add database-backed FAQ items for Homepage & /faq CRUD
CREATE TABLE IF NOT EXISTS "faq_items" (
  "id" TEXT NOT NULL,
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'GENERAL',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "show_on_home" BOOLEAN NOT NULL DEFAULT true,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "faq_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "faq_items_is_active_show_on_home_sort_order_idx"
  ON "faq_items"("is_active", "show_on_home", "sort_order");

-- Add database-backed Lookbook cards for Homepage & Admin CMS CRUD
CREATE TABLE IF NOT EXISTS "lookbook_items" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "caption" TEXT NOT NULL,
  "image_url" TEXT NOT NULL,
  "href" TEXT NOT NULL DEFAULT '/shop',
  "layout" TEXT NOT NULL DEFAULT 'square',
  "overlay_id" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "lookbook_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "lookbook_items_slug_key"
  ON "lookbook_items"("slug");

CREATE INDEX IF NOT EXISTS "lookbook_items_is_active_sort_order_idx"
  ON "lookbook_items"("is_active", "sort_order");

-- Add dedicated Back-in-Stock Alerts table
CREATE TABLE IF NOT EXISTS "stock_alerts" (
  "id" TEXT NOT NULL,
  "product_id" TEXT,
  "garment" TEXT NOT NULL,
  "color" TEXT NOT NULL DEFAULT 'Default',
  "size" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "notified_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "stock_alerts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "stock_alerts_status_created_at_idx"
  ON "stock_alerts"("status", "created_at");

CREATE INDEX IF NOT EXISTS "stock_alerts_email_size_idx"
  ON "stock_alerts"("email", "size");
