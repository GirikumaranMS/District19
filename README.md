# DISTRICT19 — Custom Streetwear & T-Shirt E-Commerce

District19 is a production full-stack Indian streetwear e-commerce storefront, custom T-shirt design studio, and internal operations dashboard built with **Next.js 14 (App Router, TypeScript)**, **Tailwind CSS**, **PostgreSQL + Prisma ORM**, **Supabase Auth (Google OAuth + Email/Password)**, **Cashfree Payments (`v2023-08-01`)**, and **Cloudflare R2** media storage.

> **Repository Layout Note:** The active Next.js App Router application lives at the repository root (`app/`, `components/`, `config/`, `lib/`, `prisma/`, `scripts/`, `tests/`). Legacy `client/`, `server/`, and `database/` directories remain only as historical reference and are not used by the Next.js build or Vercel deployment.

---

## 🛠 Architecture & Tech Stack

| Layer | Technology | Details |
|---|---|---|
| **Framework** | Next.js `14.2.35` (App Router, TypeScript `^5.7`) | React Server Components by default; Client Components for interactive UI (`next lint`, `tsc --noEmit`) |
| **Styling** | Tailwind CSS `^3.4`, `lucide-react` | Dark streetwear palette (`#0A0A0A` canvas, `#141414` cards, `#FBBF24` / `#D9FF43` accents), responsive desktop & mobile layouts |
| **Database & ORM** | PostgreSQL (Supabase) + Prisma `^5.22` | `User`, `Session`, `Product`, `ProductVariant` (`XXS`–`5XL`, GSM, SKU, `imageUrl`, stock), `Cart`, `CartItem`, `Order`, `OrderItem`, `Payment`, `Address`, `BlankStock`, `WebhookEvent`, `CustomerFeedback`, `StoreSetting` |
| **Authentication & RBAC** | Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`) + DB Sessions | Google OAuth (`signInWithOAuth` + PKCE `/auth/callback`), email/password auth, persistent PostgreSQL `Session` cookies (`d19_token`, 7-day expiry, CSRF validation), optional TOTP 2FA, and server-side RBAC (`CUSTOMER`, `STAFF`, `MANAGER`, `ADMIN`, `SUPER_ADMIN`) |
| **Payments** | Cashfree Payments (`v2023-08-01` + JS SDK v3) | Server-authoritative INR pricing (`POST /api/checkout`), online prepaid only (**UPI, Cards, NetBanking — COD disabled**), HMAC-SHA256 verified webhooks (`/api/cashfree-webhook` & `/api/payments/cashfree/webhook`), Cashfree Verify API (`/api/payments/cashfree/verify`), idempotent fulfillment & refund handling |
| **Media Storage** | Cloudflare R2 (`@aws-sdk/client-s3`, `s3-request-presigner`) | Role-checked presigned PUT uploads (`POST /api/upload/presign`) and `/api/upload` helper for admin assets & custom artwork, with local disk fallback in development |
| **3D & Custom Studio** | Three.js `0.187`, `@react-three/fiber`, `@react-three/drei`, Zod | Interactive 360° scroll viewer, `/walking-viewer` GLB customizer with transparent PNG overlay & WebM/MP4 export, GSM fabric weights, and placement pricing |
| **Testing** | Vitest `^2.1.9` & Playwright `^1.65` | Integration & E2E suites for Cashfree checkout/webhooks, RBAC, session persistence, feedback moderation, wishlist, and storefront flows |

---

## ⚡ Key Features

### Storefront (`app/(store)/*`)
- **Homepage (`/`)**: Server-rendered Hero Slider, Latest Drop & Best Sellers from PostgreSQL, interactive 360° Scroll T-Shirt section, **Know Your Print Placement** guide (6 positions), Lookbook, and SEO FAQ blocks.
- **Shop, Collections & Instant Search (`/shop`, `/collections/[slug]`, `/search`)**: Multi-faceted filters (category, size, color swatches, INR price ranges, search, sort) backed by PostgreSQL and cached search index (`GET /api/products/search-index`).
- **Product Detail (`/product/[slug]`)**: Dynamic color/size variant picker updating variant-specific `imageUrl`, live SKU, net available stock (`stock - reservedStock`), Size Guide, and product reviews.
- **Custom Studio & 3D Viewer (`/customize`, `/walking-viewer`)**: Configure Oversized Tees (`₹799` all-included), Regular T-shirts (`₹599`), Hoodies, and Sweatshirts with selectable GSM fabric weights, placements, artwork upload, and live 3D GLB preview/video export.
- **Cart, Wishlist & Cashfree Checkout (`/cart`, `/wishlist`, `/checkout`, `/payment-status`, `/order-confirmation/[id]`)**:
  - **Free Shipping starting at ₹1** (configurable via PostgreSQL `StoreSetting` / `/admin/settings`).
  - Slide-out Cart Drawer (`CartDrawer.tsx`) & `/cart` page with coupon codes and live inventory checks.
  - `/wishlist` protected with login return-redirect and dedicated `error.tsx` recovery boundary.
  - Cashfree Hosted/Drop-in Checkout (`POST /api/checkout`) validating all item prices, coupons, and shipping server-side against PostgreSQL before creating a Cashfree payment session. Cash on Delivery (COD) is rejected server-side.
- **Customer Account (`/account`, `/account/profile`, `/account/addresses`, `/account/orders`, `/account/designs`)**: Persistent session login across refreshes, saved addresses, custom studio drafts, order history, and order tracking (`/track-order`).
- **Customer Feedback & Policy Pages (`/feedback`, `/about`, `/contact`, `/faq`, `/shipping-policy`, `/terms`, `/privacy-policy`, `/refund-policy`, `/size-guide`)**:
  - `/feedback` (linked in Footer) provides 1–5 star ratings, quick tags (`Fit`, `Fabric`, `Print quality`, `Delivery`), XSS-escaped comments, rate limiting, and approved rating breakdown.

### Admin & Operations Console (`app/admin/*`)
- **Access & Routing**: `/admin` redirects admins to `/admin/dashboard` and non-admins/logged-out users to `/admin/login`. Signed-in `CUSTOMER` accounts receive `403 Forbidden` on admin pages and APIs. Admin login includes PostgreSQL-backed rate limiting and optional 2FA.
- **Modules**: `/admin/dashboard`, `/admin/products`, `/admin/orders`, `/admin/inventory`, `/admin/customers`, `/admin/coupons`, `/admin/analytics`, `/admin/cms`, `/admin/media`, `/admin/feedback` (approve/hide/delete reviews), and `/admin/settings` (shipping thresholds, customizer weights, gateway & store configuration).

---

## 🔌 Core API Endpoints

| Route | Purpose |
|---|---|
| `POST /api/checkout` | Validates cart, prices, coupons, shipping & stock in PostgreSQL and creates a Cashfree order (`order_meta.return_url` + `notify_url`) |
| `GET / HEAD / POST /api/cashfree-webhook` | Cashfree webhook endpoint (re-exported at `/api/payments/cashfree/webhook`, `/api/webhooks/cashfree`, `/api/payments/webhook`); supports dashboard `GET`/`HEAD` & test pings, verifies `x-webhook-signature` (HMAC-SHA256), double-checks via Cashfree Get Order API, and idempotently fulfills/refunds orders via `WebhookEvent` |
| `GET /api/payments/cashfree/return` & `POST /api/payments/cashfree/verify` | Handles customer redirect return from Cashfree and verifies payment state against Cashfree PG API |
| `GET /auth/callback` | Exchanges Supabase Auth PKCE code (Google OAuth), links/creates Prisma `User` (`supabaseUserId`), claims guest orders & sets session cookie |
| `GET / POST /api/auth/me`, `/login`, `/logout`, `/admin-login` | Persistent PostgreSQL session restoration (`GET /api/auth/me`), storefront login/logout, and rate-limited admin login |
| `GET / POST /api/feedback` & `/api/admin/feedback` | Public approved feedback & rate-limited submission; admin moderation (`PENDING`, `APPROVED`, `HIDDEN`, delete) |
| `POST /api/upload/presign` & `POST /api/upload` | Issues role-checked Cloudflare R2 presigned PUT URLs (or local fallback in dev) for product media and custom artwork |
| `GET / POST / PATCH / DELETE /api/cart` | Server-persisted cart management with PostgreSQL variant & stock validation |
| `GET / POST /api/orders` | Authenticated order history and order creation checks (rejects COD requests) |

---

## 🚀 Getting Started Locally

### 1. Configure Environment Variables
Copy [.env.example](./.env.example) to `.env` (for local development) or add these variables in your **Vercel Project Settings -> Environment Variables** (never commit real `.env` secrets):
```bash
cp .env.example .env
```

```bash
# ==============================================================================
# 1. POSTGRESQL (Supabase Pooler + Direct Migration Connection)
# ==============================================================================
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require"
DIRECT_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-1-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require"

# ==============================================================================
# 2. APP URLS, STOREFRONT CONFIG & FOOTER / LEGAL METADATA
# ==============================================================================
NEXT_PUBLIC_APP_URL="https://district19.in"
APP_BASE_URL="https://district19.in"
SITE_URL="https://district19.in"
ROOT_DOMAIN="district19.in"
NEXTAUTH_URL="https://district19.in"
ALLOWED_ORIGINS="https://district19.in,https://www.district19.in"

NEXT_PUBLIC_STORE_NAME="District19"
NEXT_PUBLIC_CONTACT_EMAIL="district19official@gmail.com"
NEXT_PUBLIC_LEGAL_NAME="District19 Apparel"
NEXT_PUBLIC_BUSINESS_ADDRESS=""            # Optional registered business address
NEXT_PUBLIC_GSTIN=""                       # Optional GSTIN
NEXT_PUBLIC_YOUTUBE_URL=""                 # Optional footer/social link
NEXT_PUBLIC_FACEBOOK_URL=""                # Optional social page URL (not login)
NEXT_PUBLIC_FACEBOOK_HANDLE=""             # Optional social handle

# ==============================================================================
# 3. AUTHENTICATION, SESSIONS, ADMIN (/admin) & DEV CONSOLE (/tech) SECRETS
# ==============================================================================
# Generate separate 32+ char random secrets for production
NEXTAUTH_SECRET="<32+_char_random_secret>"
JWT_SECRET="<32+_char_random_secret>"
SESSION_SECRET="<32+_char_random_secret>"
ENCRYPTION_KEY="<32+_char_random_secret>"

# Isolated Admin Panel (/admin) — separate from storefront Customer auth
ADMIN_JWT_SECRET="<32+_char_random_secret>"
ADMIN_SESSION_SECRET="<32+_char_random_secret>"
ADMIN_ENCRYPTION_KEY="<32+_char_random_secret>"

# Isolated /tech Developer Console
TECH_JWT_SECRET="<32+_char_random_secret>"
TECH_ENCRYPTION_KEY="<32+_char_random_secret>"

# Storefront Auth Policy
NEXT_PUBLIC_AUTH_POLICY="required"         # "required" | "optional"
NEXT_PUBLIC_GUEST_CHECKOUT="false"
ALLOW_DEV_OTP_ECHO="false"                 # Always false in production

# ==============================================================================
# 4. SUPABASE AUTH & GOOGLE OAUTH
# ==============================================================================
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT_REF].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<supabase_publishable_or_anon_key>"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="<supabase_publishable_key>"
SUPABASE_URL="https://[PROJECT_REF].supabase.co"
SUPABASE_ANON_KEY="<supabase_anon_key>"
SUPABASE_SERVICE_ROLE_KEY="<supabase_service_role_key>"

GOOGLE_CLIENT_ID="<google_oauth_client_id>"
GOOGLE_CLIENT_SECRET="<google_oauth_client_secret>"
AUTH_REDIRECT_URL="https://district19.in/api/auth/oauth/google/callback"

# ==============================================================================
# 5. CASHFREE PAYMENTS (Live / Sandbox)
# ==============================================================================
CASHFREE_APP_ID="<cashfree_app_id>"
CASHFREE_SECRET_KEY="<cashfree_secret_key>"
CASHFREE_WEBHOOK_SECRET="<cashfree_webhook_secret>"
CASHFREE_BASE="https://api.cashfree.com/pg"  # Live: https://api.cashfree.com/pg | Sandbox: https://sandbox.cashfree.com/pg
CASHFREE_MODE="production"                 # "production" | "sandbox"
CASHFREE_ENV="production"                  # "production" | "sandbox"

# ==============================================================================
# 6. EMAIL NOTIFICATIONS (Gmail SMTP STARTTLS + Priority Queue)
# ==============================================================================
EMAIL_PROVIDER="gmail"
EMAIL_FROM="District19 <district19official@gmail.com>"
EMAIL_FROM_NAME="District19"
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="district19official@gmail.com"
SMTP_PASS="<16_char_gmail_app_password>"
EMAIL_DAILY_CAP="450"
EMAIL_UNSUBSCRIBE_SECRET="<32+_char_random_secret>"

# Shared secret for /api/cron/email-queue and /api/cron/cleanup-uploads
CRON_SECRET="<32+_char_random_secret>"

# ==============================================================================
# 7. CLOUDFLARE R2 MEDIA STORAGE
# ==============================================================================
# Leave R2_* empty in local dev to fall back to local disk uploads
STORAGE_PROVIDER="r2"
R2_ACCOUNT_ID="<cloudflare_account_id>"
R2_ACCESS_KEY_ID="<r2_access_key_id>"
R2_SECRET_ACCESS_KEY="<r2_secret_access_key>"
R2_BUCKET="<r2_bucket_name>"
R2_BUCKET_NAME="<r2_bucket_name>"
R2_PUBLIC_URL="https://media.district19.in"
NEXT_PUBLIC_R2_PUBLIC_URL="https://media.district19.in"

# ==============================================================================
# 8. REDIS CACHE-ASIDE (Optional — falls back cleanly to Postgres if omitted)
# ==============================================================================
REDIS_URL=""                               # e.g. rediss://default:<pass>@<host>:<port>
REDIS_PASSWORD=""
REDIS_TLS="true"

# ==============================================================================
# 9. /tech DEVELOPER MONITORING CONSOLE (Read-only external integrations)
# ==============================================================================
VERCEL_TOKEN=""
VERCEL_PROJECT_ID=""
VERCEL_TEAM_ID=""
GITHUB_TOKEN=""
GITHUB_REPO="GirikumaranMS/District19"
ALERT_EMAIL_TO="district19official@gmail.com"
TELEGRAM_BOT_TOKEN=""
TELEGRAM_CHAT_ID=""
TECH_UPTIME_WEBHOOK_SECRET="<32+_char_random_secret>"
```

**GitHub Actions Secrets & Variables** (for `.github/workflows/email-queue.yml` & `.github/workflows/uptime.yml`):
- Secrets: `CRON_SECRET`, `TECH_UPTIME_WEBHOOK_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `ALERT_EMAIL_TO`
- Optional Variables: `SITE_EMAIL_CRON_URL`, `SITE_HEALTH_URL`, `SITE_UPTIME_PING_URL`

### 2. Install, Migrate & Seed Database
```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```

Useful helper scripts in [package.json](./package.json):
- **Promote an existing user to `SUPER_ADMIN`:** `npm run admin:promote -- user@example.com`
- **Seed 100+ catalog products:** `npm run seed:catalog-100`
- **Seed / clean `[TEST]` sample tees:** `npm run seed:test-tees` (`-- --dry-run`) / `npm run cleanup:test-tees`
- **Migrate legacy DB rows:** `npx tsx --env-file=.env scripts/migrate-legacy-data.ts`

### 3. Run Development Server
- **Standard Next.js dev server:** `npm run dev` (`http://localhost:3000`)
- **1-click local setup & start:** `npm run start:local` (or `start.bat` / `.\start.ps1` / `./start.sh` / `docker-compose up --build`)

---

## 🧪 Verification & Deployment

Run lint, typechecking, integration tests, and production build checks:
```bash
npm run lint
npm run typecheck
npx vitest run --no-file-parallelism --testTimeout=45000 tests/cashfree-checkout.test.ts tests/auth-rbac.test.ts tests/auth-policy.test.ts tests/foundation.test.ts tests/feedback.test.ts tests/session-auth.test.ts tests/admin-access.test.ts tests/wishlist.test.ts
npm run build
```

For deployment checklists and troubleshooting, see [docs/PHASE5_VERIFICATION_CHECKLIST.md](./docs/PHASE5_VERIFICATION_CHECKLIST.md) and [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

---

## 🧼 Build Cache Hygiene

Clear `.next`, `.next-build`, and test artifacts anytime with:
```bash
npm run clean
```

---

## 📜 License
© 2026 District19. All rights reserved.
