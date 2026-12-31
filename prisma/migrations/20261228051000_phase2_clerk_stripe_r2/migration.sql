-- Phase 2 Migration: Clerk Auth linkage, Stripe Checkout/Webhook fields & Cloudflare R2 object keys
-- Reversible: ALTER TABLE ... DROP COLUMN IF EXISTS ...

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "clerk_id" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_clerk_id_key" ON "User"("clerk_id");
CREATE INDEX IF NOT EXISTS "User_clerk_id_idx" ON "User"("clerk_id");

ALTER TABLE "ProductVariant"
  ADD COLUMN IF NOT EXISTS "image_url" TEXT;

ALTER TABLE "CartItem"
  ADD COLUMN IF NOT EXISTS "custom_artwork_key" TEXT;

ALTER TABLE "OrderItem"
  ADD COLUMN IF NOT EXISTS "custom_artwork_key" TEXT;

ALTER TABLE "WebhookEvent"
  ALTER COLUMN "source" SET DEFAULT 'stripe';

ALTER TABLE "Payment"
  ALTER COLUMN "paymentProvider" SET DEFAULT 'stripe',
  ALTER COLUMN "paymentMethod" SET DEFAULT 'CARD',
  ADD COLUMN IF NOT EXISTS "stripe_session_id" TEXT,
  ADD COLUMN IF NOT EXISTS "stripe_payment_intent_id" TEXT,
  ADD COLUMN IF NOT EXISTS "stripe_customer_id" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Payment_stripe_session_id_key" ON "Payment"("stripe_session_id");
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_stripe_payment_intent_id_key" ON "Payment"("stripe_payment_intent_id");
