-- Supabase Auth User ID linkage (idempotent & reversible)
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "supabase_user_id" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_supabase_user_id_key" ON "User"("supabase_user_id");
CREATE INDEX IF NOT EXISTS "User_supabase_user_id_idx" ON "User"("supabase_user_id");
