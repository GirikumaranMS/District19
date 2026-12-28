# DISTRICT19 — Security Controls

- **Transport & Headers:** `helmet` enabled, `X-Powered-By` disabled, HTTPS enforced in production, strict `CORS` allowlist parsed from `FRONTEND_URL`.
- **Rate Limiting:** Global `/api/v1` limiter (`120 req/min`) and stricter auth endpoint limiter (`25 req / 15 min`).
- **Authentication & RBAC:** Server-side Bearer token verification against Supabase Auth, database-backed role lookup (`profiles.role` in `customer | admin | production_staff | order_staff`), strict `.strict()` Zod DTOs preventing mass-assignment, and DB trigger `trg_profiles_role_guard` blocking self-role-escalation.
- **Database Isolation:** Row Level Security (`RLS`) enabled on all 27 tables (`006_rls_storage_rpc.sql`) and private Supabase storage buckets (`customer-uploads`, `production-exports`).
- **Secrets & Logging:** Only `VITE_*` variables are exposed to `client/`; `SUPABASE_SERVICE_ROLE_KEY`, Razorpay secrets, and email/Shiprocket credentials stay exclusively inside `server/`. Pino redacts auth headers, keys, tokens, and passwords automatically.
