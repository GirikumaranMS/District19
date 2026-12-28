# DISTRICT19 — Production Deployment Architecture

## 1. Frontend (`client/` → Vercel)
- Root Directory: `client`
- Build Command: `npm run build`
- Output Directory: `dist`
- Routing config: `client/vercel.json` (SPA fallback to `/index.html`)
- Environment variables:
  - `VITE_API_URL` = `https://<render-api-host>/api/v1`
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

## 2. Backend API (`server/` → Render)
- Blueprint: `render.yaml` (`rootDir: server`, health check `/api/v1/health`)
- Required environment variables (`NODE_ENV=production`):
  - `FRONTEND_URL` (comma-separated allowed origins for strict CORS)
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY` (server-only)
  - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
  - `EMAIL_PROVIDER` (`resend`), `EMAIL_API_KEY`
  - Optional: `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD` (otherwise shipments run in `MANUAL` carrier mode)

## 3. Database & Storage (Supabase PostgreSQL)
- Run SQL migrations `database/migrations/001_core_auth_profiles.sql` through `006_rls_storage_rpc.sql` in order.
- Configure Razorpay Webhook URL to `https://<render-api-host>/api/v1/payments/webhook` with `payment.captured` and `payment.failed` events enabled.
