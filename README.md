# DISTRICT19 — Custom Streetwear & T-Shirt E-Commerce

District19 is a full-stack Indian streetwear e-commerce storefront, custom T-shirt studio, and in-house operations suite built with **Next.js 14 (App Router, TypeScript)**, **Tailwind CSS**, **PostgreSQL + Prisma ORM**, **Supabase Auth (Google OAuth + Email/Password)**, **Stripe Checkout & Webhooks**, and **Cloudflare R2** media storage.

---

## 🛠 Architecture & Tech Stack

| Layer | Technology | Details |
|---|---|---|
| **Framework** | Next.js `14.2.35` (App Router, TypeScript) | React Server Components by default; Client Components only for interactive UI |
| **Styling** | Tailwind CSS `^3.4`, `lucide-react` | Dark streetwear palette (`#0A0A0A` canvas, `#FBBF24` amber accent, responsive desktop & mobile layouts) |
| **Database & ORM** | PostgreSQL (Supabase) + Prisma `^5.22` | `User`, `Product`, `ProductVariant` (`XXS`–`5XL`, GSM, SKU, `imageUrl`, stock), `Cart`, `CartItem`, `Order`, `OrderItem`, `Payment`, `Address`, `BlankStock`, `WebhookEvent` |
| **Authentication** | Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`) + DB RBAC | Google & Facebook OAuth (`signInWithOAuth` + PKCE `/auth/callback`), email/password auth, Prisma `User.supabaseUserId` linking & role enforcement (`CUSTOMER`, `STAFF`, `MANAGER`, `ADMIN`, `SUPER_ADMIN`) |
| **Payments** | Stripe Checkout Sessions + Webhooks | Server-authoritative INR pricing (`POST /api/checkout`), idempotent webhook fulfillment (`POST /api/webhooks/stripe`), stock decrement & cart clearing |
| **Media Storage** | Cloudflare R2 (`@aws-sdk/client-s3`) | Short-lived presigned PUT upload URLs (`POST /api/upload/presign`) for admin media & custom artwork, with local dev fallback |
| **3D / Customizer** | Three.js / `@react-three/fiber` + Zod | Interactive 3D viewer, GSM fabric weight tiers, placement pricing & validated custom design snapshots |
| **Testing** | Vitest & Playwright | Integration suites for RBAC, Stripe checkout/webhooks, Supabase Auth sync & storefront flows |

> **Repository Note:** The active migrated application lives at the repository root (`app/`, `components/`, `config/`, `lib/`, `prisma/`, `scripts/`). Legacy `client/`, `server/`, and `database/` directories are kept untouched strictly for reference.

---

## ⚡ Key Features

### Storefront (`app/(store)/*`)
- **Homepage (`/`)**: Server-rendered hero slider, Latest Drop grid from PostgreSQL, Know Your Print section, Lookbook, Community Reviews & SEO FAQ blocks.
- **Shop Catalog (`/shop`)**: Server-rendered catalog (`app/(store)/shop/page.tsx`) with URL-synced multi-faceted filters (`ShopCatalogClient.tsx`) across category, size (`XXS`–`5XL`), color swatches, INR price ranges, search, and sort order.
- **Product Detail (`/product/[slug]`)**: Dynamic color/size variant picker updating variant-specific `imageUrl`, live SKU, net available stock (`stock - reservedStock`), interactive Size Guide modal, and verified reviews.
- **Custom Studio (`/customize`, `/walking-viewer`)**: Interactive 3D/custom garment configurator supporting fabric weight options (GSM), placement positions, and custom artwork uploads.
- **Cart & Checkout (`/cart`, `/checkout`, `/order-confirmation/[id]`)**: Slide-out cart drawer & full cart page with coupon validation, PostgreSQL inventory checks (`lib/actions/cart.ts`), Stripe Hosted Checkout (`POST /api/checkout`), and optional Cash on Delivery (`/api/orders`).
- **Customer Account (`/account/*`)**: Supabase-protected profile, saved addresses, custom drafts, wishlist, and server-rendered order history (`/account/orders`) with live tracking & cancellation support.

### Admin & Operations Console (`app/admin/*`)
- Role-protected by both `middleware.ts` and `app/admin/layout.tsx` (`CUSTOMER` accounts receive `403 Forbidden`; `admin.*` subdomains return `404`; `noindex, nofollow` headers enforced).
- Modules: Overview analytics, Products & Variants CRUD, Inventory & Blank Stock ledgers, Order fulfillment & refunds, Customers, Coupons, CMS, Media Library, and Store Settings.

---

## 🔌 Core API Endpoints

| Route | Purpose |
|---|---|
| `POST /api/checkout` | Re-validates cart prices, coupons, shipping & stock against PostgreSQL and creates a Stripe Checkout Session in INR paise |
| `POST /api/webhooks/stripe` | Verifies `stripe-signature` on raw body, handles `checkout.session.completed`, decrements variant/blank stock, clears user cart & deduplicates via `WebhookEvent` |
| `GET /auth/callback` | Exchanges Supabase Auth PKCE code (Google / Facebook OAuth), links/creates Prisma `User` (`supabaseUserId`), claims guest orders & sets session cookie |
| `POST /api/upload/presign` | Issues role-checked Cloudflare R2 presigned PUT URLs for product/banner assets and customer artwork |
| `GET / POST / PATCH / DELETE /api/cart` | Authenticated cart persistence & live PostgreSQL re-pricing |
| `GET / POST /api/orders` | Order history & COD order creation |

---

## 🚀 Getting Started Locally

### 1. Configure Environment Variables
Copy [.env.example](./.env.example) to `.env` and populate your keys (never commit `.env`):
```bash
cp .env.example .env
```
Required groups in `.env`:
- **PostgreSQL (Supabase):** `DATABASE_URL` and `DIRECT_URL` (`?sslmode=require`)
- **Supabase Auth:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (and optional `SUPABASE_SERVICE_ROLE_KEY`) — configure Redirect URLs (`http://localhost:3000/auth/callback` and `https://district19.in/auth/callback`) in Supabase Auth Settings
- **Stripe:** `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- **Cloudflare R2:** `STORAGE_PROVIDER="r2"`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`

### 2. Install, Migrate & Seed Database
```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```
If migrating existing legacy rows (backfilling `ProductVariant.imageUrl`, normalizing emails for account linking, annotating legacy payments), run:
```bash
npx tsx --env-file=.env scripts/migrate-legacy-data.ts
```

### 3. Run Development Server & Local Startup Scripts
- **Standard Next.js dev server:** `npm run dev` (serves at `http://localhost:3000`)
- **Docker Postgres + App:** `docker-compose up --build`
- **1-Click scripts:** `start.bat` (Windows), `.\start.ps1` (PowerShell), `./start.sh` (macOS/Linux), or `npm run start:local`

---

## 🧪 Verification & Deployment

Run typechecking, integration tests, and production build checks:
```bash
npm run typecheck
npx vitest run --fileParallelism=false --testTimeout=30000 --hookTimeout=30000 tests/supabase-auth.test.ts tests/stripe-checkout.test.ts tests/auth-rbac.test.ts tests/backend-parity.test.ts
npm run build
```

For step-by-step **Stripe CLI webhook testing**, **Supabase Google OAuth testing**, **Cloudflare R2 CORS setup**, and **Vercel + Supabase deployment**, see [docs/PHASE5_VERIFICATION_CHECKLIST.md](./docs/PHASE5_VERIFICATION_CHECKLIST.md).

---

## 🧼 Build Cache Hygiene

- Clear `.next`, `.next-build`, and test artifacts anytime with:
  ```bash
  npm run clean
  ```

---

## 📜 License
© 2026 District19. All rights reserved.
