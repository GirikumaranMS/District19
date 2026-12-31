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
Copy [.env.example](./.env.example) to `.env` and populate your values (never commit `.env`):
```bash
cp .env.example .env
```
Key groups in `.env`:
- **PostgreSQL (Supabase):** `DATABASE_URL` (pooler) and `DIRECT_URL` (direct/session pooler for migrations)
- **Supabase Auth:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — set Redirect URLs (`http://localhost:3000/auth/callback`, `https://district19.in/auth/callback`) in Supabase Auth URL Configuration
- **Cashfree Payments:** `CASHFREE_APP_ID` (or `CASHFREE_CLIENT_ID`), `CASHFREE_SECRET_KEY` (or `CASHFREE_CLIENT_SECRET`), `CASHFREE_BASE` (`https://api.cashfree.com/pg` for live or `https://sandbox.cashfree.com/pg` for sandbox), `CASHFREE_WEBHOOK_SECRET`, `SITE_URL` (`https://district19.in`)
- **Cloudflare R2:** `STORAGE_PROVIDER="r2"`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` / `R2_BUCKET_NAME`, `R2_PUBLIC_URL` (leave `R2_*` empty in dev to store uploads locally)
- **Email / Maintenance:** `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `CRON_SECRET`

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
