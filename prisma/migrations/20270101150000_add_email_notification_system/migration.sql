-- Add ticket tracking & reply metadata to ContactMessage
ALTER TABLE "ContactMessage"
  ADD COLUMN IF NOT EXISTS "ticket_number" TEXT,
  ADD COLUMN IF NOT EXISTS "replied_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "replied_by_email" TEXT;

-- Backfill unique ticket numbers for any existing support queries
UPDATE "ContactMessage"
SET "ticket_number" = 'Q-' || UPPER(SUBSTR(MD5("id"), 1, 6))
WHERE "ticket_number" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "ContactMessage_ticket_number_key"
  ON "ContactMessage"("ticket_number");

-- Add persistent single-use hashed password reset tokens for storefront users
CREATE TABLE IF NOT EXISTS "user_password_reset_tokens" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "used_at" TIMESTAMP(3),
  "ip_address" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "user_password_reset_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_password_reset_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_password_reset_tokens_token_hash_key"
  ON "user_password_reset_tokens"("token_hash");

CREATE INDEX IF NOT EXISTS "user_password_reset_tokens_user_id_used_at_idx"
  ON "user_password_reset_tokens"("user_id", "used_at");

-- Add background priority email queue & delivery log table
CREATE TABLE IF NOT EXISTS "email_notification_jobs" (
  "id" TEXT NOT NULL,
  "idempotency_key" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'ORDER',
  "priority" INTEGER NOT NULL DEFAULT 2,
  "recipient" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "html_body" TEXT NOT NULL,
  "text_body" TEXT,
  "payload_json" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "max_attempts" INTEGER NOT NULL DEFAULT 3,
  "next_attempt_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sent_at" TIMESTAMP(3),
  "sent_date_key" TEXT,
  "provider" TEXT NOT NULL DEFAULT 'gmail',
  "provider_message_id" TEXT,
  "last_error" TEXT,
  "related_entity" TEXT,
  "related_entity_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "email_notification_jobs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "email_notification_jobs_idempotency_key_key"
  ON "email_notification_jobs"("idempotency_key");

CREATE INDEX IF NOT EXISTS "email_notification_jobs_status_priority_next_attempt_at_created_at_idx"
  ON "email_notification_jobs"("status", "priority", "next_attempt_at", "created_at");

CREATE INDEX IF NOT EXISTS "email_notification_jobs_sent_date_key_status_idx"
  ON "email_notification_jobs"("sent_date_key", "status");

CREATE INDEX IF NOT EXISTS "email_notification_jobs_recipient_created_at_idx"
  ON "email_notification_jobs"("recipient", "created_at");

CREATE INDEX IF NOT EXISTS "email_notification_jobs_type_created_at_idx"
  ON "email_notification_jobs"("type", "created_at");
