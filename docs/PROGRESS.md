# DISTRICT19 — Upgrade Progress & Phase Checklist

Tracking progress across all phases according to the District19 engineering, design, and SEO specification.

---

## Phase Status Summary

| Phase | Description | Status | Completion Date |
|---|---|---|---|
| **Phase 0** | Discovery & Architectural Audit | **Complete** | 2026-11-19 |
| **Phase 1** | Foundation: Config, Brand Rename, Returns Removal, Prisma Schema | **Complete** | 2026-11-19 |
| **Phase 2** | Auth & Admin Shell: RBAC Matrix, Security, Responsive Shell, Tests | **Pending Approval** | — |
| **Phase 3** | Public Site UI: Hero Slider, Home Order, Customizer Cards, Placements, How It Works | Pending | — |
| **Phase 4** | 360° Tee Pipeline: 3D Model, Blender Headless Render, 72 WebP Frames, Canvas | Pending | — |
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

### Phase 1: Foundation (Complete)
- [x] Create `/config/site.ts` as the single source of truth for brand, contact, pricing, and policies
- [x] Brand rename audit: scrub all leftover "Custom Drip" / Chennai-specific hardcoded text
- [x] Complete Return Policy removal: delete `/returns` if present, scrub return/refund text across store, footer, product info, and add 301 redirect from `/returns` to `/`
- [x] Update Terms page with editable "Cancellation & defects" paragraph complying with consumer protection
- [x] Update Prisma schema: User roles (`SUPER_ADMIN`, `MANAGER`, `STAFF`, `CUSTOMER`), blank stock, ready stock, `StockMovement`, `OrderEvent`, `CustomDesignRequest`, `AuditLog`, `ContentBlock` / revisions, `NotificationTemplate`, `BulkEnquiry`, `ContactMessage`
- [x] Generate Prisma client, migrations / db push, and update `prisma/seed.ts`
- [x] Set up ESLint (`.eslintrc.json`), Vitest (`vitest.config.ts`), Playwright (`playwright.config.ts`), and npm test/typecheck scripts
- [x] Fix baseline TypeScript errors in `app/api/auth/sso/route.ts` and `lib/storage/storage-provider.ts`
- [x] Verify production build (`next build`) and test suite all pass cleanly
- **Files**: `config/site.ts`, `next.config.mjs`, `middleware.ts`, `prisma/schema.prisma`, `prisma/schema.postgresql.prisma`, `prisma/seed.ts`, `app/(store)/(info)/terms/page.tsx`, `components/layout/Footer.tsx`, `lib/auth/jwt.ts`, `tests/foundation.test.ts`
- **Acceptance Test**: Typecheck passes with 0 errors; ESLint passes with 0 errors; Vitest runs 6/6 tests passing; `next build` passes with 64/64 routes; `/returns` returns 301/308 redirect to `/`; no returns references in footer/terms.

### Phase 2: Auth and Admin Shell
- [ ] Secure RBAC matrix implementation (`SUPER_ADMIN`, `MANAGER`, `STAFF`) with server-side authorization guards on all admin API routes and server actions
- [ ] Admin authentication hardening: hashed passwords with bcrypt, session timeout, rate limiting on login attempts, CSRF protection, optional TOTP 2FA
- [ ] Audit logging for all administrative mutations (actor, action, entity, timestamp, before/after diffs)
- [ ] Responsive Admin Shell: navigation, global search, breadcrumbs, toasts, confirmation dialogs, loading/skeleton states, empty states, error boundaries, noindex robots meta
- [ ] Unit/Integration tests: verify server-side authorization blocks `STAFF` from executing `MANAGER` or `SUPER_ADMIN` actions
- **Files**: `lib/auth/*`, `app/admin/layout.tsx`, `app/admin/login/page.tsx`, `middleware.ts`, `tests/auth-rbac.test.ts`
- **Acceptance Test**: Staff cannot perform manager actions; login rate limits after failed attempts; admin pages contain `noindex`; responsive layout works across 375px, 768px, and 1440px.

### Phase 3: Public Site UI
- [ ] A1: Full-width Hero Slider with 4 admin-editable slides, reserved aspect ratio (no CLS), priority loading on slide 1, autoplay 5s with pause on hover/touch, keyboard navigation, reduced-motion support, Custom Studio overlay with chips and scrim
- [ ] A2: Homepage section reordering (Hero -> Latest Drop row -> Real Community reviews strip -> WHY DISTRICT19 360 Tee -> SEO FAQ block -> Follow the drop Instagram block)
- [ ] A4: Customize / Custom Studio page: live front/back preview with drag + resize print areas, 6 numbered step cards (01 Garment, 02 Colour, 03 Fabric Weight, 04 Prints, 05 Your Design, 06 Size & Quantity), dynamic DB-driven pricing and inventory
- [ ] A5: "Know Your Print Placement" section (6 strategic positions, interactive marker hover, responsive 2-column layout)
- [ ] A6: "How It Works" 3-step cards + CTA card with WhatsApp and Instagram direct links
- [ ] A7: Restyle Sign In and Empty Cart states in brutalist streetwear card style
- [ ] A8: Header and Footer updates with DB-driven links, wishlist, cart drawer, and removal of return references
- **Files**: `components/home/*`, `app/(store)/page.tsx`, `app/(store)/customize/page.tsx`, `components/layout/Header.tsx`, `components/layout/Footer.tsx`, `components/cart/EmptyCart.tsx`
- **Acceptance Test**: Zero CLS on slider; customize flow correctly calculates prices from DB; empty cart displays new card UI; responsive layouts match 375px, 768px, and 1440px breakpoints.

### Phase 4: 360° Tee Pipeline & Scroll Section
- [ ] Source or procedurally generate open-license 3D oversized tee model with fabric micro-texture (record license in `docs/ASSET-LICENSES.md`)
- [ ] Headless Blender script (`tools/render360.py` and `tools/README.md`) to render 72 transparent frames at 5° increments
- [ ] Decal District19 logo/branding cleanly onto the chest area
- [ ] Optimize 72 frames to transparent WebP (<4MB total payload) in `/public/images/tee-360/frame-0001.webp` ... `frame-0072.webp`
- [ ] Section A3: Sticky 100vh scroll-driven canvas container (400-500vh scroll distance), progressive preloading, 60fps RAF scroll rendering, live 0°-360° degree indicator, fading "Scroll to turn" hint
- [ ] Numbered value points (01-05) emerging sequentially with scroll, followed by "FIND YOUR DRIP" pin release
- [ ] Reduced-motion fallback (static tee + accessible list of points)
- **Files**: `tools/render360.py`, `tools/README.md`, `docs/ASSET-LICENSES.md`, `public/images/tee-360/*`, `components/home/WhyDistrict19ScrollTee.tsx`
- **Acceptance Test**: Smooth 60fps scroll under 4x CPU throttle; payload under 4MB; loop seamless between frame 72 and frame 1; reduced motion fallback works cleanly.

### Phase 5: Commerce Core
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
