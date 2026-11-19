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
