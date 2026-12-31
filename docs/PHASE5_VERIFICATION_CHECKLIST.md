# DISTRICT19 — Phase 5 Testing & Deployment Checklist

Target Stack: **Next.js 14 (App Router, TypeScript) · Tailwind CSS · PostgreSQL + Prisma · Clerk Auth · Stripe Checkout & Webhooks · Cloudflare R2**

---

## 1. Automated Verification Commands
Run locally before deploying:
```bash
npm run typecheck
npx vitest run tests/stripe-checkout.test.ts tests/phase5-clerk-migration.test.ts tests/auth-rbac.test.ts tests/backend-parity.test.ts
npm run build
```

---

## 2. Step-by-Step Local Verification (Stripe CLI + Clerk + R2)

### A. Local Stripe CLI Webhook Testing
1. Install Stripe CLI (`stripe --version`) and log in (`stripe login`).
2. Start forwarding Stripe events to your local Next.js webhook route:
   ```bash
   stripe listen --forward-to http://localhost:3000/api/webhooks/stripe
   ```
3. Copy the printed `whsec_...` signing secret into `.env` as `STRIPE_WEBHOOK_SECRET`.
4. Start the app (`npm run dev`), add a product from `/shop` or `/product/[slug]`, and submit `/checkout`.
5. Complete payment on Stripe Checkout (test card `4242 4242 4242 4242`).
6. Confirm:
   - `stripe listen` prints `200 OK` on `checkout.session.completed`.
   - PostgreSQL `Order.status` is `PROCESSING`, `Payment.status` is `COMPLETED` with `stripeSessionId` + `stripePaymentIntentId`, `ProductVariant.stock` decremented cleanly, and `CartItem` rows cleared.
   - Re-sending the same event (`stripe events resend evt_...`) returns `{ received: true, duplicate: true }` with zero double stock deduction.

### B. Clerk Auth & Admin Role Testing
1. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLERK_WEBHOOK_SECRET` in `.env`.
2. In Clerk Dashboard -> Webhooks, add endpoint `https://<your-domain>/api/webhooks/clerk` subscribing to `user.created`, `user.updated`, and `user.deleted`.
3. Sign in at `/login`:
   - Confirm Prisma `User` row is created/linked via `clerkId` and `/account/orders` renders order history server-side.
   - Visit `/admin` as a `CUSTOMER`: confirm `403 Forbidden` is rendered cleanly.
   - Set `"role": "SUPER_ADMIN"` in Clerk User `publicMetadata` (or update `User.role` in Supabase), re-open `/admin`: confirm full Admin Console access.

### C. Cloudflare R2 Presigned Uploads
1. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`, and `STORAGE_PROVIDER="r2"`.
2. Configure R2 CORS policy on the bucket allowing `PUT` and `GET` from `http://localhost:3000` and `https://district19.in`.
3. Test `POST /api/upload/presign`:
   - Customer role requesting `"products"` folder receives `403 Forbidden`.
   - Customer requesting `"custom-artwork"` receives `{ uploadUrl, key, publicUrl }`; uploading PNG via HTTP `PUT` renders via `publicUrl`.

---

## 3. Vercel & Managed Supabase Deployment Steps
1. **Database (Supabase PostgreSQL):**
   - Set `DATABASE_URL` (Supavisor pooler `?sslmode=require`) and `DIRECT_URL` (`:5432` session pooler) in Vercel Project Environment Variables.
   - Run `npx prisma migrate deploy` against production DB (do **not** commit `.env`).
2. **Vercel Deployment:**
   - Framework Preset: `Next.js` (Root Directory `.`).
   - Build Command: `npm run build` (`prisma generate && next build`).
   - Add all keys from `.env.example` (`NEXT_PUBLIC_CLERK_*`, `CLERK_*`, `NEXT_PUBLIC_STRIPE_*`, `STRIPE_*`, `R2_*`, `STORAGE_PROVIDER="r2"`, `NEXT_PUBLIC_APP_URL`).
3. **Production Webhooks:**
   - Stripe Dashboard -> Developers -> Webhooks -> Add `https://district19.in/api/webhooks/stripe` (events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`).
   - Clerk Dashboard -> Webhooks -> Add `https://district19.in/api/webhooks/clerk` (events: `user.created`, `user.updated`, `user.deleted`).
