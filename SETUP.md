# District19 Setup Guide — Google & Facebook OAuth, Security & Operations

This guide covers the manual steps required to enable **Google** and **Facebook** customer login, confirm storefront mailboxes, and manage administrator credentials safely.

---

## 1. Environment Variables (`.env`)

Copy `.env.example` to `.env` (never commit `.env` to git) and configure:

```bash
# Required Security Keys (generate strong 32+ char random strings)
NEXTAUTH_SECRET="<random-32-plus-char-secret>"
ENCRYPTION_KEY="<random-32-plus-char-key>"

# Canonical App URL
AUTH_REDIRECT_URL="http://localhost:3000"       # Production: https://district19.in
NEXT_PUBLIC_APP_URL="http://localhost:3000"     # Production: https://district19.in

# Customer OAuth Providers
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
FACEBOOK_APP_ID=""
FACEBOOK_APP_SECRET=""

# Contact Email (ensure this mailbox exists before going live)
NEXT_PUBLIC_CONTACT_EMAIL="hello@district19.in"
```

---

## 2. Google Cloud Console (Google OAuth 2.0)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select the **District19** project.
2. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External**, fill in App Name (`District19`), User Support Email (`hello@district19.in`), and Developer Contact Email.
   - Add Scopes: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   - Add Authorized Domain: `district19.in`.
   - Add test users while in Testing mode, or click **Publish App** for production.
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**:
     - `http://localhost:3000`
     - `https://district19.in`
     - `https://www.district19.in`
   - **Authorized redirect URIs**:
     - `http://localhost:3000/api/auth/oauth/google/callback`
     - `https://district19.in/api/auth/oauth/google/callback`
     - `https://www.district19.in/api/auth/oauth/google/callback`
4. Copy the generated **Client ID** and **Client Secret** into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

---

## 3. Meta for Developers (Facebook Login)

1. Open [Meta for Developers](https://developers.facebook.com/) → **My Apps → Create App**.
2. Choose **Authenticate and request data from users with Facebook Login** (or Consumer app) and link your business portfolio.
3. Under **App Settings → Basic**:
   - Add **App Domains**: `district19.in`, `www.district19.in` (add `localhost` for local testing if needed).
   - Set **Privacy Policy URL**: `https://district19.in/privacy-policy`
   - Set **User Data Deletion** URL (`Data Deletion Instructions URL`): `https://district19.in/data-deletion`
4. Under **Products → Facebook Login → Settings**:
   - Enable **Client OAuth Login** and **Web OAuth Login**.
   - Add **Valid OAuth Redirect URIs**:
     - `http://localhost:3000/api/auth/oauth/facebook/callback`
     - `https://district19.in/api/auth/oauth/facebook/callback`
     - `https://www.district19.in/api/auth/oauth/facebook/callback`
5. Ensure the `email` and `public_profile` permissions have Standard/Advanced access as needed.
6. Copy **App ID** and **App Secret** into `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET`.
7. Toggle **App Mode** at the top bar from **Development** to **Live** once Privacy Policy URL & Data Deletion URL are live.

---

## 4. Matching Auth Backend Settings & Database

Because District19 uses its own Next.js server-side OAuth routes + PostgreSQL (`prisma/schema.prisma` `oauth_accounts`), ensure:
- `npx prisma migrate deploy` has been run so `oauth_accounts` and `User.emailVerified` exist.
- `AUTH_REDIRECT_URL` matches the exact protocol & host registered in Google Cloud and Meta (`http://localhost:3000` locally, `https://district19.in` in production).
- In production, set `COOKIE_DOMAIN=".district19.in"` so cookies do not scope across unintended hosts.

---

## 5. Admin Bootstrap & Password Rotation

1. Never store real admin passwords in git, seeds, or UI.
2. When bootstrapping a fresh database, export `ADMIN_EMAIL` and `ADMIN_PASSWORD` temporarily and run:
   ```bash
   ADMIN_EMAIL="owner@district19.in" ADMIN_PASSWORD="<strong-unique-password>" npm run prisma:seed
   ```
3. Clear those variables from shell history / deployment secrets if only used once, and rotate any previously seeded demo password inside the database immediately before launch (and optionally enable 2FA in Admin → Store Settings).

---

## 6. Mailbox & Legal Review Checklist

- Confirm `hello@district19.in` mailbox (and SMTP credentials if sending Forgot Password emails) is active.
- Review and finalize the draft policy at `/returns-refunds` before linking binding timelines.
- Optionally populate `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_GSTIN`, `NEXT_PUBLIC_BUSINESS_ADDRESS`, `NEXT_PUBLIC_FACEBOOK_URL`, and `NEXT_PUBLIC_YOUTUBE_URL` in `.env` so footer compliance fields appear dynamically.
