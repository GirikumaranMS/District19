# DISTRICT19 — Modern Streetwear & Lifestyle T-Shirt E-Commerce

District19 is a production-ready, ultra-premium streetwear T-shirt e-commerce platform built with Next.js (App Router), TypeScript, Tailwind CSS, Prisma ORM, and PostgreSQL.

![District19 Hero Banner](https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=1600&auto=format&fit=crop&q=85)

---

## ⚡ Key Highlights

- **Aesthetic**: Minimal, Bold, Editorial, Monochromatic streetwear palette (`#0A0A0A`, `#F7F7F5`, `#181818`, `#262626`).
- **Storefront**:
  - **Homepage**: Editorial Hero with brand motto (*"WEAR YOUR DISTRICT"*), Category Banners (Oversized, Graphic Tees, Minimal, Limited Drops), New Arrivals carousel, The District19 Edit (Best Sellers), Parallax Promo Banner, Asymmetric Brand Story, Collection Showcase, Instagram Community Gallery, and Newsletter Priority Signup.
  - **Shop Catalog**: Desktop sidebar with multi-faceted filtering (Category, Size XS–XXL, Color, Price Range) and mobile bottom sheet drawer.
  - **Product Details (PDP)**: Multi-angle high-res image gallery with fullscreen lightbox, Color swatches that dynamically switch images & stock, Size selector with live stock urgency alerts, Interactive Size Guide modal (Inches/CM metric toggle), Product Specs Accordions (Material, Fit, Care, Shipping), Verified Customer Review system with photo badges, Related Products, and Recently Viewed items.
  - **Cart & Slideout Drawer**: Fast slide-out drawer, Free shipping threshold meter (₹999 threshold), promo code discount engine (`WELCOME10`, `DISTRICT20`), and full cart review page.
  - **4-Step Checkout**: Distraction-free checkout covering Contact, Delivery Address, Courier Speed (Standard vs. Express), and Payment options (UPI, Credit/Debit Cards, NetBanking, COD, Mock/Razorpay/Stripe).
  - **Order Confirmation**: Branded order success receipt with carrier waybill tracking and timeline.
  - **Customer Portal**: Account Dashboard, Order Tracking History with status badges, Address Book manager, Wishlist with 1-click Move to Cart, and Profile Security.
- **Admin Management Suite (`/admin`)**:
  - **Overview Analytics**: Revenue metrics (₹1,24,500+), Orders count, AOV, Customers, Low Stock alerts, and Revenue trend timeline.
  - **Product Management**: Full catalog CRUD with multi-variant generator (Sizes × Colors × SKU × Stock), tags, pricing, and image upload.
  - **Inventory Controller**: SKU-level stock adjuster with low-stock alerts.
  - **Orders Admin**: Order fulfillment pipeline (Processing → Packed → Shipped → Out for Delivery → Delivered) with tracking numbers.
  - **Customer Management**: Customer insights, total spent, and join dates.
  - **Coupons**: Percentage & fixed discount builder.
  - **Homepage CMS**: Live homepage editor for announcement bar, hero headlines, and banners without code changes.
  - **Media Library**: Visual asset manager with image URL copy utility.
  - **Store Settings**: Free shipping rules, tax settings, payment gateway simulator toggles.

---

## 🛠 Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS, Lucide Icons, CSS Animations
- **Database & ORM**: Prisma ORM with PostgreSQL (local container via `docker-compose.yml`, managed Postgres in production)
- **Authentication**: JWT token cookies with Bcrypt password hashing
- **Deployment**: Docker, Docker Compose, Multi-stage Dockerfile

---

## 🚀 1-Click Local Startup

### Option A: Windows (Batch / Double Click)
Double-click `start.bat` or run:
```cmd
start.bat
```

### Option B: Windows PowerShell
```powershell
.\start.ps1
```

### Option C: macOS / Linux / Git Bash
```bash
chmod +x start.sh
./start.sh
```

### Option D: NPM
```bash
npm run start:local
```

This single command will:
1. Verify Node.js
2. Install dependencies (`npm install`)
3. Initialize the Prisma database & seed 12+ streetwear items, reviews, admin accounts
4. Launch the Next.js dev server on `http://localhost:3000` and open your browser automatically!

---

## 🔑 Account Setup

### Super Admin & Staff Bootstrap
- **Admin Login URL**: [http://localhost:3000/admin/login](http://localhost:3000/admin/login)
- Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your environment before running `npm run prisma:seed`.
- Follow [SETUP.md](./SETUP.md) for Google & Facebook customer OAuth setup.

### Promo Codes
- `WELCOME10`: 10% off entire order
- `DISTRICT20`: Flat ₹200 off on orders above ₹1,499
- `FREESHIP`: Free express shipping

---

## 🐳 Docker Deployment

To launch District19 with PostgreSQL in isolated containers:
```bash
docker-compose up --build
```
The application will be accessible at [http://localhost:3000](http://localhost:3000).

---

## 🗄 Database & Migration Workflow

District19 uses PostgreSQL exclusively with Prisma ORM. No SQLite or destructive resets are used.

### Local Development Setup:
1. Start the PostgreSQL container:
   ```bash
   docker-compose up -d postgres
   ```
2. Apply Prisma migrations:
   ```bash
   npx prisma migrate dev
   ```
3. Seed baseline catalog, blank stock, and admin credentials:
   ```bash
   npm run prisma:seed
   ```

### Production Deployment:
Apply migrations safely without schema resets:
```bash
npm run prisma:deploy     # executes: prisma migrate deploy
```

---

## 🧼 Development Build Hygiene & Cache Management

To prevent cache corruption between Next.js dev server, production builds, and Playwright tests:
- **Build Isolation**: Production builds output to an isolated `.next-build` directory (`cross-env NEXT_DIST_DIR=.next-build next build`), keeping the active `.next` development server cache intact and uncorrupted.
- **Stop dev before building**: For clean standalone production verification, stop the dev server before executing production builds.
- **Clear cache**: Clear all development and build caches at any time using:
  ```bash
  npm run clean
  ```

---

## 📜 License
© 2026 District19. All rights reserved.