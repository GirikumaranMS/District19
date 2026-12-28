# DISTRICT19 — Project Overview

**Brand:** DISTRICT19
**Tagline:** YOUR FIT. YOUR STORY. YOUR DISTRICT.
**Market & Currency:** India (`INR` / `₹`)

## Mission
District19 is an integrated e-commerce storefront, browser-based custom apparel design studio (Fabric.js), and in-house manufacturing/order fulfillment system supporting both ready-made graphic drops and customer-designed garments.

## Architecture Overview
- **`client/`**: React 18 + Vite + TypeScript SPA with Tailwind CSS, Radix UI (`shadcn/ui` primitives), React Router DOM, Zustand, TanStack Query, React Hook Form + Zod, and Fabric.js.
- **`server/`**: Node.js + Express + TypeScript modular monolith (`/api/v1`) with Zod validation, Pino structured logging, Helmet, strict CORS allowlists, Express Rate Limit, Sharp + Multer upload processing, Razorpay payments, Shiprocket shipping abstraction, and Supabase Auth/Storage integration.
- **`database/`**: Version-controlled PostgreSQL SQL migrations, RLS policies, transactional RPC functions, seeds, and database tests.
- *(Note: Existing root Next.js storefront files remain preserved intact during phased rollout.)*
