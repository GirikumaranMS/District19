-- CreateTable
CREATE TABLE IF NOT EXISTS "tech_users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'VIEWER',
    "password_hash" TEXT NOT NULL,
    "two_factor_secret" TEXT,
    "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
    "last_totp_counter" INTEGER NOT NULL DEFAULT 0,
    "recovery_codes" TEXT,
    "token_version" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "last_login_ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tech_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tech_sessions" (
    "id" TEXT NOT NULL,
    "tech_user_id" TEXT NOT NULL,
    "jti" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tech_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tech_check_snapshots" (
    "id" TEXT NOT NULL,
    "service_key" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "latency_ms" INTEGER,
    "summary" TEXT,
    "payload_json" TEXT NOT NULL,
    "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "checked_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tech_check_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tech_incidents" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'WARNING',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "details_json" TEXT,
    "source" TEXT NOT NULL DEFAULT 'internal',
    "notified_channels" TEXT,
    "acknowledged_by" TEXT,
    "acknowledged_at" TIMESTAMP(3),
    "resolved_by" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tech_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tech_log_entries" (
    "id" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'INFO',
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadata_json" TEXT,
    "ip_hash" TEXT,
    "actor_masked" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tech_log_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tech_users_email_key" ON "tech_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tech_sessions_jti_key" ON "tech_sessions"("jti");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tech_sessions_tech_user_id_revoked_at_idx" ON "tech_sessions"("tech_user_id", "revoked_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tech_sessions_expires_at_idx" ON "tech_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tech_check_snapshots_service_key_key" ON "tech_check_snapshots"("service_key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tech_check_snapshots_checked_at_idx" ON "tech_check_snapshots"("checked_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tech_incidents_status_created_at_idx" ON "tech_incidents"("status", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tech_incidents_fingerprint_status_idx" ON "tech_incidents"("fingerprint", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tech_log_entries_created_at_category_level_idx" ON "tech_log_entries"("created_at", "category", "level");

-- AddForeignKey
ALTER TABLE "tech_sessions" ADD CONSTRAINT "tech_sessions_tech_user_id_fkey" FOREIGN KEY ("tech_user_id") REFERENCES "tech_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
