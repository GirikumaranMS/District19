# DISTRICT19 — Upgrade Progress & Phase Checklist

Tracking progress across all phases according to the District19 engineering, design, and SEO specification.

---

## Phase Status Summary

| Phase | Description | Status | Completion Date |
|---|---|---|---|
| **Phase 0** | Discovery & Architectural Audit | **Complete** | 2026-11-19 |
| **Phase 1** | Foundation: Config, Brand Rename, Returns Removal, Prisma Schema | **Complete** | 2026-11-19 |
| **Phase 2** | Auth & Admin Shell: RBAC Matrix, Security, Responsive Shell, Tests | **Complete & Hardened** | 2026-11-19 |
| **Phase 3** | Public Site UI: Hero Slider, Home Order, Customizer Cards, Placements, How It Works | **Complete (Awaiting Approval)** | 2026-11-19 |
| **Phase 4** | 360° Tee Pipeline: 3D Model, Blender Headless Render, WebP Frame Sets, Canvas | **Complete (Awaiting Approval)** | 2026-12-03 |
| **Phase 5** | Commerce Core: Stock Model, Reservations, Pricing, Checkout, Queue, Tests | Pending | — |
| **Phase 6** | Order Tracker & Notifications: Public Tracker, Events, Email, WhatsApp | Pending | — |
| **Phase 7** | Content Editor, Media Library, Dashboard Analytics, Inboxes | Pending | — |
| **Phase 8** | SEO / GEO / AEO, Security, Lighthouse Audit, End-to-End Tests & Docs | Pending | — |

---

## Detailed Task Checklist

### Phase 0: Discovery (Current)
- [x] Inspect existing repo structure, dependencies, database models, and routes
- [x] Identify compiler errors (`app/api/auth/sso/route.ts`, `lib/storage/storage-provider.ts`) and missing configs (`.eslintrc.json`)
- [x] Map gaps between current codebase and target specification
- [x] Initialize `docs/PROGRESS.md` with complete phased roadmap and acceptance criteria
- [x] Formulate specific brand, geo, pricing, and infrastructure questions for the client
- [x] Output Phase 0 Discovery Report and request explicit user approval

### Phase 1: Foundation (Complete & Remediated)
- [x] Database: Exclusively PostgreSQL configured in `prisma/schema.prisma` with Docker Compose container (`district19-postgres` on port 5433 to prevent conflict with local Windows PostgreSQL). All SQLite databases removed from dev; `dev.db.backup` untracked from git and ignored.
- [x] Single schema: Removed duplicate `prisma/schema.postgresql.prisma`. Schema pushed and seeded cleanly against PostgreSQL.
- [x] Brand rename audit: Scrubbed all leftover "Custom Drip" and Chennai-specific hardcoded text from components, footer, contact, and config.
- [x] Complete Return Policy removal: No return policy in footer, menu, terms, shipping, or product pages; permanent 301 redirects for `/returns`, `/return`, `/refunds`, `/refund`, `/exchange` to `/`.
- [x] Real placeholder route `/track-order`: Implemented at `app/(store)/track-order/page.tsx` with "Coming Soon (Launching Phase 6)" and `robots: { index: false, follow: false }`.
- [x] Logo assets: Real brand logo `public/images/logo.png` / `logo.jpg` processed to generate high-resolution transparent cutout `public/images/logo-transparent.png`. `public/brand/logo.svg` explicitly commented and documented as "temporary placeholder" and not used in production headers.
- [x] Unverified business claims moved to config: Free-shipping threshold (₹999), 3–7 day delivery, 48-hour defect notice, no-return policy text, and ₹499 min custom price moved to `config/site.ts` and flagged `NEEDS OWNER CONFIRMATION`.
- [x] Removed false compliance claims: Removed claims that terms are "compliant with Indian consumer protection requirements"; updated Section 4 to "Custom Printing & Made-to-Order Production" and Section 5 to "Cancellation & Defects Protocol".
- [x] Security: Confirmed `.env`, `.env.*`, `dev.db.backup` are in `.gitignore` and untracked. `prisma/seed.ts` hardened so that when `NODE_ENV=production`, NO default passwords or sample accounts are seeded, and `SUPER_ADMIN` requires explicit env variables.
- [x] Comprehensive test suite: Vitest (9/9 passed) covering brand config, 301 redirects, absence of return policy text, full RBAC hierarchy matrix and role combination helpers; Playwright smoke test (4/4 passed across Desktop Chrome & Mobile Safari) asserting 200 OK and zero console errors.
- [x] Screenshots: 12 responsive screenshots captured at 375px, 768px, and 1440px for Home, Contact, Terms, and Footer in `docs/screenshots/`.
- **Files**: `config/site.ts`, `prisma/schema.prisma`, `prisma/seed.ts`, `docker-compose.yml`, `.env.example`, `.gitignore`, `app/(store)/track-order/page.tsx`, `app/(store)/(info)/terms/page.tsx`, `components/layout/Header.tsx`, `components/layout/Footer.tsx`, `app/admin/layout.tsx`, `tests/foundation.test.ts`, `tests/smoke.spec.ts`, `scripts/capture-screenshots.mjs`
- **Acceptance Test**: Typecheck passes (0 errors); ESLint passes (0 errors); Vitest 9/9 passing; Playwright 4/4 passing; `next build` 65/65 passing; `/returns` returns 301 redirect to `/`.

---

## Items Awaiting Owner Confirmation (NEEDS OWNER CONFIRMATION)

The following operational values have been centralized in `/config/site.ts` as editable defaults. They await store owner review and confirmation:

1. **Free Shipping Threshold** (`siteConfig.shipping.freeShippingThreshold`): Currently set to `₹999` (with fallback flat shipping fee of `₹99` below threshold).
2. **Standard Delivery Window** (`siteConfig.shipping.minDays` / `maxDays`): Currently set to `3–7 business days` pan-India.
3. **Defect Notification Window** (`siteConfig.policies.defectNoticeWindowHours`): Currently set to `48 hours` from package delivery for photo reporting.
4. **No-Returns Policy Verbatim Clause** (`siteConfig.policies.noReturnsNotice`): Custom made-to-order terms stating orders cannot be cancelled once production begins and size-preference returns/exchanges are not accepted.
5. **Lowest Custom Print Starting Price** (`siteConfig.pricing.defaultMinCustomPrice`): Currently defaults to `₹499` in config (will be read dynamically from the DB print pricing matrix in Phase 5).
6. **Brand Logo File**: Currently using transparent cutout `public/images/logo-transparent.png` derived from `public/images/logo.png`. `public/brand/logo.svg` is strictly marked as a temporary placeholder and will not be used in headers or OG images unless approved.


### Phase 2: Auth and Admin Shell (Complete & Hardened)
- [x] Secure RBAC matrix implementation (`SUPER_ADMIN`, `MANAGER`, `STAFF`, `CUSTOMER`) with server-side authorization guards on all admin API routes (`lib/auth/guards.ts`)
- [x] Live PostgreSQL user check: Every `/api/admin/*` request re-validates `isActive`, `role`, and `tokenVersion` against PostgreSQL; demoted or disabled users lose access immediately.
- [x] Inactivity session timeout: Accurately labeled 8-hour inactivity sliding window with refresh on activity, server-side session invalidation via `tokenVersion` increment on logout (`/api/auth/logout`).
- [x] Rate limiting: Moved attempt counters to PostgreSQL `RateLimitAttempt` table (`lib/auth/rate-limiter.ts`); separately tracks IP and Email; progressive delay on emails prevents lockout DoS; trusted proxy IP parsed via `TRUSTED_PROXY_HEADER`; emergency unlock script provided (`scripts/unlock-account.mjs`).
- [x] CSRF protection: Multi-environment origin validator (`lib/security/csrf.ts`) rejecting `localhost` in production; strict rejection of mutations with missing Origin/Referer unless custom client header (`x-district19-client: web`) is present.
- [x] SSO route deletion: Completely removed `app/api/auth/sso/route.ts` which allowed arbitrary unauthenticated admin token minting; cleaned auth context callers.
- [x] Secrets at rest & 2FA hardening:
  - TOTP secret encrypted at rest using AES-256-GCM (`lib/security/encryption.ts`).
  - RFC 6238 TOTP anti-replay protection checking `candidateStep > lastUsedStep` (`lastTotpCounter`).
  - Single-use hashed backup recovery codes (`redeemRecoveryCode`).
  - Mandatory 2FA for `SUPER_ADMIN` with Data URI QR code setup wizard in `/admin/login`.
- [x] Audit logging: Sensitive fields (`password`, `token`, `secret`, `twoFactorSecret`, `recoveryCodes`) deeply redacted in audit logs; no update/delete API exposed.
- [x] IDOR protection & customer address API: Created `/api/account/addresses` and `[id]` with strict customer ownership checks; hardened `/api/orders/[id]` to block Customer A from reading Customer B's order.
- [x] Real DB metrics: completely eliminated all fake fallback numbers (`124500`, `248`, `+24%`, `4,296`, hardcoded top products and orders) across `/admin`, `/admin/analytics`, and `/admin/orders`; replaced with 100% live PostgreSQL database queries and styled empty states.
- [x] Responsive Admin Shell: breadcrumbs generator, role-filtered navigation menu, session timeout indicator, mobile drawer menu, dark/light theme toggle, `<meta name="robots" content="noindex, nofollow" />`.
- [x] Vitest route-level tests (`tests/auth-rbac.test.ts`): 23 comprehensive tests calling real route handlers to verify:
  - Role hierarchy (SUPER_ADMIN > MANAGER > STAFF > CUSTOMER)
  - Live DB checks: demoted or disabled users immediately get 401/403
  - Server-side logout revoking sessions via `tokenVersion`
  - IP and Email rate limiting with progressive backoff and unlock script
  - CSRF rejection of missing origins / non-whitelisted origins
  - IDOR prevention on orders and customer addresses
  - AES-256-GCM encryption & decryption
  - TOTP anti-replay and single-use hashed recovery code redemption
- [x] Screenshots: 12 responsive screenshots captured at 375px, 768px, and 1440px for Admin Login, Admin Overview, Admin Orders, and Admin Inventory in `docs/screenshots/phase2/`.
- **Files**: `lib/auth/guards.ts`, `lib/auth/rate-limiter.ts`, `lib/auth/totp.ts`, `lib/security/csrf.ts`, `lib/security/encryption.ts`, `lib/audit/logger.ts`, `app/admin/layout.tsx`, `app/admin/login/page.tsx`, `app/admin/page.tsx`, `app/admin/analytics/page.tsx`, `app/admin/orders/page.tsx`, `app/admin/inventory/page.tsx`, `app/api/account/addresses/route.ts`, `app/api/account/addresses/[id]/route.ts`, `app/api/admin/*`, `app/api/auth/*`, `scripts/unlock-account.mjs`, `tests/auth-rbac.test.ts`, `tests/foundation.test.ts`, `tests/smoke.spec.ts`
- **Acceptance Test**: Typecheck passes (0 errors); ESLint passes (0 errors); Vitest 32/32 passing; Playwright 6/6 passing across Desktop Chrome & Mobile Safari; `next build` 65/65 passing; zero fake numbers in admin; `noindex` verified.

### Phase 3: Public Site UI (Complete & Verified)
- [x] A1: Full-width Hero Slider (`components/home/HeroSlider.tsx`) with 4 slides, reserved aspect ratio (zero CLS), priority loading on slide 1, autoplay 5s with pause on hover/touch, keyboard navigation, reduced-motion support, Custom Studio overlay with chips and scrim
- [x] Original AI Streetwear Images: 3 AI-generated lookbook images via `image-generator` + 1 macro fabric texture + 1 vector flat lay placement guide, converted to WebP in `public/images/hero/` and `public/images/placements/`, prompts documented in `docs/image-prompts.md`
- [x] A2: Homepage section reordering in `app/(store)/page.tsx` (Hero -> Latest Drop row -> Real Community reviews strip with zero fake reviews -> WHY DISTRICT19 360 Tee -> Print Placements -> How It Works -> SEO FAQ block -> Follow the drop Instagram block)
- [x] A4: Customize / Custom Studio page (`app/(store)/customize/page.tsx`): live front/back preview with drag + resize print areas, 6 numbered step cards (01 Garment, 02 Colour, 03 Fabric Weight, 04 Prints, 05 Your Design, 06 Size & Quantity), dynamic DB-driven pricing, out-of-stock sizes show "Notify me" email capture modal (`/api/stock/notify`)
- [x] A5: "Know Your Print Placement" section (`components/home/PrintPlacements.tsx`) with 6 strategic positions, interactive pulsing marker hover, responsive 2-column layout
- [x] A6: "How It Works" 3-step cards (`components/home/HowItWorks.tsx`) + WhatsApp/Instagram direct CTA card using confirmed contact configs
- [x] A7: Restyle Sign In (`app/(store)/(auth)/login/page.tsx`) and Empty Cart states (`components/cart/EmptyCart.tsx`) in brutalist streetwear card style
- [x] A8: Header and Footer updates with DB-driven links, wishlist, cart drawer, and complete removal of return references
- **Files**: `components/home/*`, `app/(store)/page.tsx`, `app/(store)/customize/page.tsx`, `components/cart/EmptyCart.tsx`, `components/cart/CartDrawer.tsx`, `app/(store)/(auth)/login/page.tsx`, `app/api/stock/notify/route.ts`, `docs/image-prompts.md`, `scripts/capture-phase3-screenshots.mjs`
- **Acceptance Test**: Typecheck passed (0 errors); ESLint passed (0 errors); Vitest 40/40 passed; Playwright 10/10 passed across Desktop Chrome & Mobile Safari; `next build` 63/63 passed; all 15 responsive screenshots captured at 375px, 768px, 1440px.

### Phase 4: 360° Tee Pipeline & Scroll Section
- [x] Procedurally generated oversized tee model (`tools/render360.py`), geometry kept in sync with the Custom Studio mesh (crew-neck opening, no side-view "prongs")
- [x] Headless Blender script (`tools/render360.py`, `tools/README.md`) rendering transparent WebP frames directly: 144 desktop frames (1080 px, 2.5° steps) + 72 mobile frames (640 px) + `manifest.json` with a cache-busting version
- [x] District19 crest decals on the left chest and centre back
- [x] Section A3 (`components/home/WhyDistrict19Teaser.tsx`): sticky 100svh stage in a 440–520svh section, frames load only near the viewport (coarse to fine), RAF loop only while visible and moving, cross-faded sub-frame turning, live degree readout + progress line, fading "Scroll to turn" hint, drag to turn, mouse push + sheen
- [x] Numbered value points (01–05) emerging sequentially with scroll, followed by the "Your turn" CTA stage
- [x] Reduced-motion fallback (static tee + accessible list of points)
- [x] Site motion: `components/ui/Reveal.tsx` scroll reveals on homepage sections and product grids, hero/section blends, inset reviews panel with coverflow carousel (`components/home/ReviewsCoverflow.tsx`), card lift, button press, Custom Studio price pop
- **Files**: `tools/render360.py`, `tools/README.md`, `public/images/tee-360/{1080,640}/*`, `public/images/tee-360/manifest.json`, `components/home/WhyDistrict19Teaser.tsx`, `components/home/tee360/*`, `components/ui/Reveal.tsx`, `components/home/ReviewsCoverflow.tsx`, `tests/tee360.test.ts`
- **Acceptance Test**: Smooth scroll under 4x CPU throttle; payload under budget; loop seamless between the last frame and frame 1; reduced motion fallback works cleanly.

### Phase 5: Commerce Core
- [ ] Real drag-and-resize print areas on the front/back preview of Customize (not just sliders), with live price update
- [ ] Inventory & Stock Model: Blank stock (garment x colour x size x GSM) with onHand, reserved, available, lowStockThreshold; Ready-made stock per product variant
- [ ] Atomic stock reservation (15-minute checkout lock, release on expiry/cancel, convert on payment) with database row-level locking to prevent concurrent overselling
- [ ] Stock movement ledger recording all additions, deductions, reservations, and wastage
- [ ] Offers, Coupons, and Dynamic Pricing engine (percentage, fixed, cart tiers, print cost matrix)
- [ ] Razorpay checkout integration with pluggable provider architecture (test mode keys support + mock fallback)
- [ ] Custom design request queue in Admin: review, approve, request changes, or reject artwork
- [ ] Unit & concurrency tests for stock reservation, coupon rules, and price computation
- **Files**: `lib/stock/*`, `lib/pricing/*`, `app/api/checkout/*`, `app/api/orders/*`, `app/admin/products/*`, `app/admin/inventory/*`, `tests/stock-concurrency.test.ts`
- **Acceptance Test**: Concurrency test passes proving zero overselling; coupon validation enforces constraints; custom design approval workflow updates order state.

### Phase 6: Order Tracker & Notifications
- [ ] Public order tracking route `/track-order` supporting Order ID + (phone or email) lookup with strict rate limiting and non-guessable IDs (`D19-2026-XXXXXX`)
- [ ] Order timeline visualization: Order placed -> Payment confirmed -> Design review -> Printing -> Quality check -> Packed -> Shipped -> Out for delivery -> Delivered (plus Cancelled / On hold)
- [ ] Synchronized customer account view at `/account/orders/[id]`
- [ ] Order events table logging status changes, actors, notes, and timestamps
- [ ] Transactional Email provider interface (Resend / Brevo / SMTP) with responsive HTML and plain-text templates
- [ ] WhatsApp notifications: prefilled `wa.me` customer care and admin quick-action links, extensible to official WhatsApp Business API
- [ ] Playwright E2E test: Admin changes order status -> customer timeline updates in real time
- **Files**: `app/(store)/track-order/page.tsx`, `app/(store)/account/orders/[id]/page.tsx`, `lib/email/*`, `lib/notifications/*`, `tests/order-tracking.spec.ts`
- **Acceptance Test**: Non-matching phone/email cannot access tracking; Playwright test verifies status change updates live UI; WhatsApp links generate valid encoded URLs.

### Phase 7: Content Editor, Media Library & Analytics Dashboard
- [ ] No-code homepage card and content block editor with drag-and-drop ordering, draft/publish lifecycle, and revision rollback
- [ ] Media Library with automated WebP/AVIF generation, alt-text tagging, category folders, and usage tracking
- [ ] Instagram media integration: curated library asset tagging or official API sync
- [ ] Admin Analytics Dashboard: revenue, orders, AOV, units sold, custom vs ready-made ratio, geographic distribution, sales charts (Recharts), and CSV exports
- [ ] Bulk enquiry & contact inbox with quotation builder and status management
- [ ] Customer review moderation workflow (approve, feature, reply)
- **Files**: `app/admin/page.tsx`, `app/admin/cms/*`, `app/admin/media/*`, `app/admin/enquiries/*`, `app/admin/reviews/*`
- **Acceptance Test**: Content changes in admin reflect immediately on storefront; CSV exports contain valid data; media uploads convert and store WebP/AVIF.

### Phase 8: SEO / GEO / AEO & Final Comprehensive Audit
- [ ] Technical SEO: dynamic `sitemap.xml`, `robots.txt`, breadcrumbs, canonical links, OpenGraph / Twitter cards, SSR/ISR caching
- [ ] Core Web Vitals optimization: image sizing, font display swap, lazy loading, LCP < 2.5s, CLS < 0.1, INP < 200ms
- [ ] JSON-LD Structured Data: Organization, WebSite, ClothingStore, Product + Offer (strictly no returnPolicy), FAQPage, HowTo, BreadcrumbList
- [ ] GEO & Local SEO: City-specific landing pages (`/custom-t-shirt-printing-{city}`, `/bulk-tshirt-printing-{city}`), Google Business Profile checklist
- [ ] AEO (Answer Engine Optimization): Question-led headings with 40-60 word concise answers, comparison tables, `/llms.txt`, and `/llms-full.txt`
- [ ] Full automated audit: Lighthouse mobile score >= 90, schema validation, link checker, secrets scanner, security headers check
- [ ] Complete documentation: `README.md`, `docs/admin-guide.md`, `docs/image-prompts.md`, `docs/ASSET-LICENSES.md`, `docs/seo-launch-checklist.md`
- **Files**: `app/sitemap.ts`, `app/robots.ts`, `app/llms.txt/route.ts`, `app/llms-full.txt/route.ts`, `docs/*`
- **Acceptance Test**: Lighthouse mobile score >= 90 on Home, Shop, Product, Customize; schema passes Google Rich Results test; full Playwright test suite passes.


---

## Full-Stack Modular Monolith Architecture (React + Express + Supabase PostgreSQL)

All 13 implementation phases of the modular monolith (`client/`, `server/`, `database/`) have been completed and verified:

| Phase | Deliverables | Status |
|---|---|---|
| **Phase 1–2** | `client/`, `server/`, `database/migrations/001`–`006`, `seed.sql`, `schema-and-rls.sql` | **Complete & Tested** |
| **Phase 3–5** | Supabase Auth & RBAC API, Storefront (`HomePage`, `ShopPage`, `ProductDetailPage`, Account), Catalog API | **Complete & Tested** |
| **Phase 6** | Fabric.js v6 Design Studio (`client/src/editor/*`), SVG/Sharp sanitization & versioned Design API | **Complete & Tested** |
| **Phase 7–8** | Authoritative INR pricing, Coupons, Stock-locked Orders (`d19_reserve_order_stock`), Razorpay HMAC verify & idempotent webhooks (`d19_confirm_paid_order`) | **Complete & Tested** |
| **Phase 9–10** | Blank & Material inventory ledgers, Production Queue state machine, Shiprocket/Manual dispatch adapter, `/admin/*` Operations SPA | **Complete & Tested** |
| **Phase 11–13** | Transactional Email service, Notification API, SEO meta tags, `render.yaml`, `client/vercel.json`, `.github/workflows/ci-v2.yml`, `docs/TESTING.md`, `docs/DEPLOYMENT.md` | **Complete & Tested** |
