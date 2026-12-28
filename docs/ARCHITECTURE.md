# DISTRICT19 — Modular Monolith Architecture

## Directory Topology
- `client/src/` — React + Vite SPA, Zustand stores, TanStack Query services, Fabric.js editor (`editor/`), customer pages (`pages/`), admin & production views (`admin/`).
- `server/src/config/` — Zod startup env parser (`env.ts`), Pino redacted logger (`logger.ts`), Supabase admin client (`supabase.ts`), OpenAPI 3.1 document (`openapi.ts`).
- `server/src/middleware/` — Helmet, strict CORS allowlist, rate limiters, auth/RBAC guards, centralized Zod/AppError handler.
- `server/src/modules/` — Domain slices (`auth`, `categories`, `products`, `variants`, `inventory`, `designs`, `cart`, `orders`, `payments`, `production`, `shipments`, `customers`, `reports`).
- `server/src/integrations/` — Replaceable external adapters (`razorpay/`, `shiprocket/`, `email/`, `storage/`).
- `database/` — Versioned PostgreSQL SQL migrations, RLS policies, RPC functions, seeds, and constraint tests.

## API Conventions (`/api/v1`)
All JSON endpoints respond with `{ success: true, data, meta? }` or `{ success: false, error: { code, message, details? } }`.
OpenAPI JSON specification is served at `GET /api/v1/docs.json`.
