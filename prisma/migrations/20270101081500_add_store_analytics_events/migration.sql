-- CreateTable
CREATE TABLE IF NOT EXISTS "store_analytics_events" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "user_id" TEXT,
    "event_type" TEXT NOT NULL,
    "path" TEXT,
    "product_id" TEXT,
    "product_slug" TEXT,
    "product_name" TEXT,
    "search_query" TEXT,
    "result_count" INTEGER,
    "metadata_json" TEXT,
    "device_type" TEXT,
    "referrer_host" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "store_analytics_events_created_at_event_type_idx" ON "store_analytics_events"("created_at", "event_type");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "store_analytics_events_event_type_product_id_created_at_idx" ON "store_analytics_events"("event_type", "product_id", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "store_analytics_events_session_id_created_at_idx" ON "store_analytics_events"("session_id", "created_at");
