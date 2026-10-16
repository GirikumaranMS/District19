# District19 Domain & Hosting Configuration Guide

This guide details the complete hosting and subdomain architecture for **District19**:

| Host / URL | Role | Target Route / Port | Environment |
| :--- | :--- | :--- | :--- |
| **`https://district19.in`** | Main Brand Storefront | `/` (Next.js Port 3000) | Production |
| **`https://www.district19.in`** | Canonical WWW Alias | `/` (Next.js Port 3000) | Production |
| **`https://admin.district19.in`** | Admin Control Panel | `/admin` (Next.js Port 3000) | Production |
| **`https://dev.district19.in`** | PR / Staging / Preview | Port 3001 (or Staging Container) | Staging / PR |
| **`http://localhost:3000`** | Local Storefront | `/` | Development |
| **`http://admin.localhost:3000`** | Local Admin Subdomain | `/admin` | Development |
| **`http://localhost:3000/admin`** | Local Admin Direct Path | `/admin` | Development |

---

## 1. How Subdomain Routing Works

Routing is powered by Next.js edge middleware at [`middleware.ts`](file:///c:/Users/girim/Desktop/districk19/middleware.ts):

1. **`admin.district19.in` (and `admin.localhost:3000`)**:
   - Visiting `/` internally rewrites to `/admin` without changing the URL.
   - Visiting `/products`, `/orders`, `/inventory`, `/customers`, etc., rewrites to `/admin/products`, `/admin/orders`, etc.
   - Visiting `/login` remains accessible for authentication.
2. **`district19.in` (Production Storefront)**:
   - Serves the customer-facing streetwear store.
   - If an admin types `https://district19.in/admin`, the middleware issues a 308 redirect to `https://admin.district19.in/admin`.
3. **`localhost:3000` (Local Development)**:
   - The redirect is bypassed for `localhost`. You can either use `http://localhost:3000/admin` or `http://admin.localhost:3000` (which Chrome, Edge, and Firefox automatically resolve to `127.0.0.1:3000`).
4. **`dev.district19.in` (PR / Staging)**:
   - Configured for PR previews and branch staging with isolated testing.

---

## 2. DNS Configuration (Namecheap, GoDaddy, Cloudflare, Route53, Hostinger)

Add the following DNS records in your domain registrar's DNS Management panel for **`district19.in`**:

| Record Type | Host / Name | Target / Points To | TTL | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **A** | `@` | `<YOUR_SERVER_PUBLIC_IP>` | Auto / 300 | Main root domain (`district19.in`) |
| **CNAME** | `www` | `district19.in` (or IP) | Auto / 300 | WWW redirect |
| **CNAME** | `admin` | `district19.in` (or IP) | Auto / 300 | Admin panel (`admin.district19.in`) |
| **CNAME** | `dev` | `district19.in` (or IP) | Auto / 300 | PR preview / staging (`dev.district19.in`) |

*(Replace `<YOUR_SERVER_PUBLIC_IP>` with your VPS or server public IP address).*

---

## 3. Environment Variables Configuration

### Production ([`.env.production`](file:///c:/Users/girim/Desktop/districk19/.env.production))
```env
# Database
DATABASE_URL="postgresql://postgres:your_secure_password@postgres:5432/district19?schema=public"

# Domain Configuration
ROOT_DOMAIN="district19.in"
ADMIN_DOMAIN="admin.district19.in"
DEV_DOMAIN="dev.district19.in"

# Enables unified session cookie across district19.in and admin.district19.in
COOKIE_DOMAIN=".district19.in"

# App URLs
NEXTAUTH_SECRET="district19-streetwear-production-secret-jwt-key-2026"
NEXTAUTH_URL="https://district19.in"
NEXT_PUBLIC_APP_URL="https://district19.in"
NEXT_PUBLIC_ADMIN_URL="https://admin.district19.in"
```

### Localhost ([`.env`](file:///c:/Users/girim/Desktop/districk19/.env))
```env
DATABASE_URL="file:./dev.db"
ROOT_DOMAIN="localhost:3000"
ADMIN_DOMAIN="admin.localhost:3000"
DEV_DOMAIN="dev.localhost:3000"
NEXTAUTH_URL="http://localhost:3000"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_ADMIN_URL="http://admin.localhost:3000"
```

---

## 4. Production Deployment Options

### Option A: VPS (Ubuntu 22.04 / 24.04) with Docker & Nginx (Recommended)

1. **Clone repository onto the server:**
   ```bash
   git clone <YOUR_GIT_REPO_URL> /var/www/district19
   cd /var/www/district19
   ```

2. **Copy production environment file:**
   ```bash
   cp .env.production .env
   ```

3. **Install Certbot & Obtain Free SSL Certificates:**
   ```bash
   sudo apt update
   sudo apt install certbot python3-certbot-nginx -y
   sudo certbot certonly --standalone -d district19.in -d www.district19.in -d admin.district19.in -d dev.district19.in
   ```

4. **Start the production stack:**
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```

5. **Run Prisma migrations on production database:**
   ```bash
   docker compose -f docker-compose.prod.yml exec web npx prisma db push
   docker compose -f docker-compose.prod.yml exec web npm run prisma:seed
   ```

---

### Option B: Deploying on Vercel

If deploying via Vercel:
1. Push your repository to GitHub.
2. In Vercel Project Settings > **Domains**, add:
   - `district19.in` (Production domain)
   - `admin.district19.in` (Production domain)
   - `dev.district19.in` (Preview / Staging branch domain)
3. Set the Environment Variables (`ROOT_DOMAIN`, `ADMIN_DOMAIN`, `COOKIE_DOMAIN`, `DATABASE_URL`, `NEXTAUTH_SECRET`).
4. Vercel automatically issues and provisions SSL certificates for all subdomains. The included [`middleware.ts`](file:///c:/Users/girim/Desktop/districk19/middleware.ts) handles all rewrites instantly.

---

## 5. Localhost Development

To test the application locally:
- **Run with batch script**: Run `.\start.bat` in Windows terminal.
- **Run with PowerShell**: Run `.\start.ps1`.
- **Run directly**:
  ```bash
  npm run dev
  ```

### Accessing in Browser:
- **Storefront**: [http://localhost:3000](http://localhost:3000)
- **Admin Dedicated Login**: [http://localhost:3000/admin/login](http://localhost:3000/admin/login) or [http://admin.localhost:3000/login](http://admin.localhost:3000/login)
- **Admin Subdomain**: [http://admin.localhost:3000](http://admin.localhost:3000)
- **Admin Direct Path**: [http://localhost:3000/admin](http://localhost:3000/admin)
- **Default Admin Credentials**:
  - Email: `admin@district19.in`
  - Username: `admin`
  - Password: `district19admin`
  - Role: `SUPER_ADMIN`
