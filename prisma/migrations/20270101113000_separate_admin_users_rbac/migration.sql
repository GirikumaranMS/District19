-- CreateTable
CREATE TABLE IF NOT EXISTS "admin_users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "role" TEXT NOT NULL DEFAULT 'MANAGER',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "password_hash" TEXT,
    "two_factor_secret" TEXT,
    "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
    "last_totp_counter" INTEGER NOT NULL DEFAULT 0,
    "recovery_codes" TEXT,
    "token_version" INTEGER NOT NULL DEFAULT 1,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMP(3),
    "last_login_method" TEXT,
    "invited_by_email" TEXT,
    "deleted_at" TIMESTAMP(3),
    "deleted_by_email" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admin_sessions" (
    "id" TEXT NOT NULL,
    "admin_user_id" TEXT NOT NULL,
    "jti" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "login_method" TEXT NOT NULL DEFAULT 'password',
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admin_invite_tokens" (
    "id" TEXT NOT NULL,
    "admin_user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'INVITE',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_by_email" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_invite_tokens_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "admin_actor_id" TEXT;
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "admin_user_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admin_users_email_key" ON "admin_users"("email");
CREATE INDEX IF NOT EXISTS "admin_users_role_status_deleted_at_idx" ON "admin_users"("role", "status", "deleted_at");
CREATE UNIQUE INDEX IF NOT EXISTS "admin_sessions_jti_key" ON "admin_sessions"("jti");
CREATE INDEX IF NOT EXISTS "admin_sessions_admin_user_id_revoked_at_idx" ON "admin_sessions"("admin_user_id", "revoked_at");
CREATE INDEX IF NOT EXISTS "admin_sessions_expires_at_idx" ON "admin_sessions"("expires_at");
CREATE UNIQUE INDEX IF NOT EXISTS "admin_invite_tokens_token_hash_key" ON "admin_invite_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "admin_invite_tokens_admin_user_id_purpose_used_at_idx" ON "admin_invite_tokens"("admin_user_id", "purpose", "used_at");
CREATE INDEX IF NOT EXISTS "AuditLog_admin_actor_id_createdAt_idx" ON "AuditLog"("admin_actor_id", "createdAt");

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_admin_actor_id_fkey" FOREIGN KEY ("admin_actor_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "admin_invite_tokens" ADD CONSTRAINT "admin_invite_tokens_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Data Migration: Move existing SUPER_ADMIN / ADMIN -> ADMIN and MANAGER / STAFF -> MANAGER into admin_users
-- without locking anyone out or deleting any customer User/Order/Address records.
INSERT INTO "admin_users" (
    "id",
    "name",
    "email",
    "phone",
    "role",
    "status",
    "is_active",
    "password_hash",
    "two_factor_secret",
    "two_factor_enabled",
    "last_totp_counter",
    "recovery_codes",
    "token_version",
    "failed_login_attempts",
    "locked_until",
    "last_active_at",
    "last_login_at",
    "last_login_method",
    "created_at",
    "updated_at"
)
SELECT
    'adm_' || u."id",
    u."name",
    LOWER(TRIM(u."email")),
    u."phone",
    CASE
        WHEN UPPER(u."role") IN ('SUPER_ADMIN', 'ADMIN') THEN 'ADMIN'
        ELSE 'MANAGER'
    END,
    CASE
        WHEN u."isActive" THEN 'ACTIVE'
        ELSE 'DISABLED'
    END,
    u."isActive",
    u."passwordHash",
    u."twoFactorSecret",
    u."twoFactorEnabled",
    COALESCE(u."lastTotpCounter", 0),
    u."recoveryCodes",
    1,
    0,
    NULL,
    COALESCE(u."lastActiveAt", NOW()),
    u."lastLoginAt",
    u."lastLoginMethod",
    u."createdAt",
    NOW()
FROM "User" u
WHERE UPPER(u."role") IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF')
ON CONFLICT ("email") DO NOTHING;

-- Backfill audit logs and stock movements created by migrated accounts so history links cleanly
UPDATE "AuditLog" al
SET "admin_actor_id" = 'adm_' || al."actorId"
WHERE al."actorId" IS NOT NULL
  AND al."admin_actor_id" IS NULL
  AND EXISTS (SELECT 1 FROM "admin_users" au WHERE au."id" = 'adm_' || al."actorId");

UPDATE "StockMovement" sm
SET "admin_user_id" = 'adm_' || sm."userId"
WHERE sm."userId" IS NOT NULL
  AND sm."admin_user_id" IS NULL
  AND EXISTS (SELECT 1 FROM "admin_users" au WHERE au."id" = 'adm_' || sm."userId");

-- Storefront User table becomes strictly CUSTOMER only (preserving all customer orders, addresses, wishlists & carts)
UPDATE "sessions" s
SET "revoked_at" = COALESCE(s."revoked_at", NOW())
FROM "User" u
WHERE s."user_id" = u."id"
  AND UPPER(u."role") IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF');

UPDATE "User"
SET "role" = 'CUSTOMER',
    "tokenVersion" = "tokenVersion" + 1
WHERE UPPER("role") IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF');
