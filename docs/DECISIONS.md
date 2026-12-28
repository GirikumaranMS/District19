# DISTRICT19 — Architecture & Dependency Decisions

Every dependency or architectural decision made throughout this project is recorded here with justification.

| Date | Topic / Dependency | Decision | Rationale |
|---|---|---|---|
| 2026-11-19 | Next.js 14 App Router | Retain existing framework | Production-ready, SSR/ISR support, unified API routes |
| 2026-11-19 | Tailwind CSS & Theme Tokens | Preserve existing theme tokens | Strictly adhere to Quality Rules: preserve brand colors, fonts, spacing, shadows |
| 2026-11-19 | PostgreSQL + Dual Schema | Add PostgreSQL production schema | Enables row-level locks and transactional stock reservation; retains SQLite for rapid dev |
| 2026-11-19 | Custom JWT Authentication | Harden existing custom JWT | Retain custom JWT per user directive; added fail-fast strong secrets, short expiry, RBAC guards |
| 2026-11-19 | ESLint & eslint-config-next | Install dev dependencies | Phase 1 tooling requirement for Next.js Core Web Vitals and static code quality |
| 2026-11-19 | Vitest | Install dev dependency | Fast, TypeScript-native unit test runner for pricing, stock, coupons, and auth logic |
| 2026-11-19 | @playwright/test | Install dev dependency | Official end-to-end browser test runner for checkout, tracking, and admin workflows |
| 2026-11-19 | qrcode & @types/qrcode | Add dependency | Generate lightweight Data URI/SVG QR codes for mandatory TOTP 2FA authenticator app scanning |
| 2026-11-20 | Next.js 14.2.35 Patch | Update from 14.2.23 to 14.2.35 | Latest 14.2.x patch to resolve published Next.js middleware bypass vulnerability (CVE-2024-46982 / CVE-2025-29927) |
| 2026-11-20 | tailwind-merge@2.6.2 | Reinstall clean dependency | Fix corrupted local module cache that caused 'Cannot find module ./vendor-chunks/tailwind-merge.js' |
| 2026-11-20 | Build Cache Isolation (`NEXT_DIST_DIR`) | Configure `.next-build` for builds/tests | Separate production builds and Playwright from `.next` dev server cache to prevent corruption |
| 2026-11-20 | Server-Side RBAC Guard Immunity | Enforce route-level auth checks | Verify all admin/order routes check DB auth server-side with zero reliance on middleware, verified by `x-middleware-subrequest` test |
| 2026-12-28 | Modular Monolith (`client/` + `server/` + `database/`) | Scaffold Vite + Express + PostgreSQL SQL alongside root Next.js | Preserves existing working Next.js codebase intact while isolating the new React+Vite+Fabric.js client, Express `/api/v1` API, and Supabase SQL migrations; keeps `#FBBF24` Amber & `"YOUR FIT. YOUR STORY. YOUR DISTRICT."` |
