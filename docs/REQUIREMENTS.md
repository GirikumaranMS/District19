# DISTRICT19 — System Requirements

## Core Product Pillars
1. **Ready-Made Storefront**: Browse, filter, search, inspect product variants (size/colour/price/stock), and check out via Razorpay.
2. **Fabric.js Online Design Studio**: Front, back, and sleeve design views with text formatting, sanitized PNG/JPG/SVG uploads, layer controls, lightweight undo/redo, resolution-independent JSON drafts, DPI checks, and separate high-res production print-surface export.
3. **Authentication & RBAC**: Supabase Auth JWT validation server-side supporting `customer`, `admin`, `production_staff`, and `order_staff` roles with strict anti-self-escalation.
4. **Checkout, Pricing & Razorpay**: Authoritative server-side INR (`NUMERIC`) pricing calculations, coupon rules, signature verification, and raw-byte idempotent webhook handling.
5. **Inventory & In-House Manufacturing**: Blank garments, printing materials, packaging materials, finished goods, stock reservations, immutable ledger movements, production job queue & QA/reprint workflow.
6. **Manual Shipping & Shiprocket Interface**: Manual tracking + pluggable Shiprocket integration layer.
