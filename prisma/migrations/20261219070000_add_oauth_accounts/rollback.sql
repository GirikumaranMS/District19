-- Rollback for 20261219070000_add_oauth_accounts
ALTER TABLE "oauth_accounts" DROP CONSTRAINT IF EXISTS "oauth_accounts_user_id_fkey";
DROP INDEX IF EXISTS "oauth_accounts_user_id_idx";
DROP INDEX IF EXISTS "oauth_accounts_provider_provider_account_id_key";
DROP TABLE IF EXISTS "oauth_accounts";

UPDATE "User" SET "passwordHash" = '' WHERE "passwordHash" IS NULL;
ALTER TABLE "User" ALTER COLUMN "passwordHash" SET NOT NULL;
ALTER TABLE "User" DROP COLUMN IF EXISTS "emailVerified";
