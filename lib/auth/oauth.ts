import crypto from "crypto";
import jwt from "jsonwebtoken";
import prisma from "@/lib/db/prisma";
import { signToken, getAuthCookieOptions } from "@/lib/auth/jwt";
import { claimGuestOrdersForUser } from "@/lib/auth/claim-guest-orders";
import { createAuditLog } from "@/lib/audit/logger";
import { NextResponse } from "next/server";

import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { buildWelcomeEmail } from "@/lib/email/templates";
import { EMAIL_PRIORITY, enqueueEmail } from "@/lib/email/queue";

export type OAuthProvider = "google";

const rawSecret = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;
if (process.env.NODE_ENV === "production" && (!rawSecret || rawSecret.length < 32)) {
  throw new Error("FATAL: NEXTAUTH_SECRET must be set (>= 32 chars) in production.");
}
const OAUTH_STATE_SECRET =
  rawSecret || "district19-dev-only-ephemeral-oauth-secret-change-me";

export const OAUTH_STATE_COOKIE = "d19_oauth_state";
export const OAUTH_PENDING_EMAIL_COOKIE = "d19_oauth_pending";

export interface OAuthStatePayload {
  state: string;
  nonce?: string;
  codeVerifier?: string;
  provider: OAuthProvider;
  returnUrl: string;
}

export function generateOAuthNonce(): string {
  return crypto.randomBytes(16).toString("hex");
}

/**
 * Decodes and validates OIDC ID token claims returned by Google Token Endpoint
 * (nonce, audience, issuer, expiration). Note the token was fetched directly over TLS
 * from oauth2.googleapis.com with client_secret + PKCE code_verifier.
 */
export function verifyGoogleIdTokenClaims(
  idToken: string | undefined,
  expectedNonce: string | undefined,
  expectedClientId: string
): boolean {
  if (!idToken) return !expectedNonce;
  try {
    const parts = idToken.split(".");
    if (parts.length !== 3) return false;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const validIssuers = new Set(["https://accounts.google.com", "accounts.google.com"]);
    if (!validIssuers.has(payload.iss)) return false;
    if (payload.aud !== expectedClientId) return false;
    if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) return false;
    if (expectedNonce && payload.nonce !== expectedNonce) return false;
    return true;
  } catch {
    return false;
  }
}

export interface PendingOAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  name: string;
  avatar?: string | null;
  returnUrl: string;
}

/**
 * Validates that redirect targets remain strictly same-origin relative paths.
 */
export function sanitizeReturnUrl(rawUrl: string | null | undefined, fallback = "/account"): string {
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;

  // Reject protocol-relative, backslash-tricked, or cross-origin URLs
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    // Disallow routing back into API auth internals or admin portal from customer flow
    if (trimmed.startsWith("/api/")) return fallback;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const allowedOrigins = new Set<string>([
      getAppBaseUrl(),
      process.env.NEXT_PUBLIC_APP_URL || "",
      process.env.AUTH_REDIRECT_URL || "",
    ]);
    const valid = Array.from(allowedOrigins).some((origin) => {
      if (!origin) return false;
      try {
        return new URL(origin).origin === parsed.origin;
      } catch {
        return false;
      }
    });
    if (valid && !parsed.pathname.startsWith("/api/")) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Invalid URL falls back safely
  }

  return fallback;
}

import { createServerClient } from "@supabase/ssr";
import { getSupabaseServerConfig } from "@/lib/auth/supabase";

export async function startSupabaseServerOAuth(
  req: Request,
  provider: "google",
  baseUrl: string,
  returnUrl: string
): Promise<NextResponse | null> {
  const { url, anonKey } = getSupabaseServerConfig();
  if (!url || !anonKey) {
    return null;
  }

  const cookieHeader = req.headers.get("cookie") || "";
  const requestCookies = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const idx = part.indexOf("=");
      if (idx === -1) return { name: part, value: "" };
      return {
        name: decodeURIComponent(part.slice(0, idx).trim()),
        value: decodeURIComponent(part.slice(idx + 1).trim()),
      };
    });

  const cookiesToSet: Array<{ name: string; value: string; options?: Record<string, any> }> = [];
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return requestCookies;
      },
      setAll(list) {
        cookiesToSet.push(...list);
      },
    },
  });

  const redirectTo = `${baseUrl}/auth/callback?next=${encodeURIComponent(returnUrl)}`;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      ...(provider === "google"
        ? { queryParams: { access_type: "offline", prompt: "select_account" } }
        : {}),
    },
  });

  if (error || !data?.url) {
    console.error(`Server Supabase ${provider} OAuth failed:`, error?.message);
    return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
  }

  const res = NextResponse.redirect(data.url);
  for (const { name, value, options } of cookiesToSet) {
    res.cookies.set(name, value, options);
  }
  return res;
}

export function getAppBaseUrl(req?: Request): string {
  if (req) {
    const url = new URL(req.url);
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const hostHeader = req.headers.get("host")?.split(",")[0]?.trim();
    const resolvedHost = forwardedHost || hostHeader;
    const forwardedProto =
      req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      url.protocol.replace(":", "") ||
      "https";

    if (resolvedHost && !resolvedHost.startsWith("0.0.0.0")) {
      return `${forwardedProto}://${resolvedHost}`.replace(/\/$/, "");
    }
    return url.origin.replace(/\/$/, "");
  }
  return (
    process.env.AUTH_REDIRECT_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function generateOAuthState(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function signOAuthCookieToken<T extends object>(payload: T, expiresIn = "10m"): string {
  return jwt.sign(payload, OAUTH_STATE_SECRET, { expiresIn: expiresIn as any });
}

export function verifyOAuthCookieToken<T extends object>(token: string | undefined): T | null {
  if (!token) return null;
  try {
    return jwt.verify(token, OAUTH_STATE_SECRET) as T;
  } catch {
    return null;
  }
}

export function getCookieValue(req: Request, name: string): string | undefined {
  const cookieHeader = req.headers.get("cookie") || "";
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

export function redirectWithOAuthError(
  baseUrl: string,
  errorCode: string,
  returnUrl?: string
): NextResponse {
  const url = new URL(`${baseUrl}/login`);
  url.searchParams.set("oauth_error", errorCode);
  if (returnUrl) {
    url.searchParams.set("redirect", sanitizeReturnUrl(returnUrl));
  }
  const res = NextResponse.redirect(url);
  res.cookies.delete(OAUTH_STATE_COOKIE);
  return res;
}

export interface ResolvedOAuthIdentity {
  provider: OAuthProvider;
  providerAccountId: string;
  email?: string | null;
  emailVerified: boolean;
  name: string;
  avatar?: string | null;
}

export type CompleteOAuthResult =
  | { status: "ok"; userId: string; email: string; name: string; role: string; tokenVersion: number }
  | { status: "error"; code: string };

/**
 * Links or creates a CUSTOMER user account for a verified OAuth identity.
 * - Never auto-logs into Admin/Staff roles over social OAuth.
 * - Links existing email accounts ONLY when emailVerified is true.
 */
export async function resolveOrCreateOAuthUser(
  identity: ResolvedOAuthIdentity,
  clientIp?: string,
  userAgent?: string
): Promise<CompleteOAuthResult> {
  const existingLink = await prisma.oAuthAccount.findUnique({
    where: {
      provider_providerAccountId: {
        provider: identity.provider,
        providerAccountId: identity.providerAccountId,
      },
    },
    include: { user: true },
  });

  if (existingLink?.user) {
    const u = existingLink.user;
    if (!u.isActive) return { status: "error", code: "account_disabled" };
    if (["SUPER_ADMIN", "MANAGER", "STAFF", "ADMIN"].includes(u.role)) {
      return { status: "error", code: "admin_must_use_password" };
    }

    await prisma.user.update({
      where: { id: u.id },
      data: {
        avatar: u.avatar || identity.avatar || undefined,
        name: u.name || identity.name,
        emailVerified: u.emailVerified || identity.emailVerified,
        lastActiveAt: new Date(),
        lastLoginAt: new Date(),
        lastLoginMethod: identity.provider,
      },
    });

    if (u.emailVerified || identity.emailVerified) {
      await claimGuestOrdersForUser(u.id, u.email, u.phone);
    }
    await createAuditLog({
      actorId: u.id,
      actorEmail: u.email,
      actorRole: u.role,
      action: "LOGIN",
      entity: "User",
      entityId: u.id,
      afterState: { method: identity.provider },
      ipAddress: clientIp,
      userAgent,
    });

    return {
      status: "ok",
      userId: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      tokenVersion: u.tokenVersion,
    };
  }

  const normalizedEmail = identity.email?.trim().toLowerCase();
  if (!normalizedEmail) {
    return { status: "error", code: "email_required" };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    if (!existingUser.isActive) return { status: "error", code: "account_disabled" };
    if (["SUPER_ADMIN", "MANAGER", "STAFF", "ADMIN"].includes(existingUser.role)) {
      return { status: "error", code: "admin_must_use_password" };
    }
    // Only link an existing account automatically if the provider verified this email
    if (!identity.emailVerified) {
      return { status: "error", code: "account_exists_different_provider" };
    }

    await prisma.$transaction([
      prisma.oAuthAccount.create({
        data: {
          userId: existingUser.id,
          provider: identity.provider,
          providerAccountId: identity.providerAccountId,
          email: normalizedEmail,
        },
      }),
      prisma.user.update({
        where: { id: existingUser.id },
        data: {
          emailVerified: true,
          avatar: existingUser.avatar || identity.avatar || undefined,
          lastActiveAt: new Date(),
          lastLoginAt: new Date(),
          lastLoginMethod: identity.provider,
        },
      }),
    ]);

    await claimGuestOrdersForUser(existingUser.id, existingUser.email, existingUser.phone);
    await createAuditLog({
      actorId: existingUser.id,
      actorEmail: existingUser.email,
      actorRole: existingUser.role,
      action: "LOGIN",
      entity: "User",
      entityId: existingUser.id,
      afterState: { linkedProvider: identity.provider },
      ipAddress: clientIp,
      userAgent,
    });

    return {
      status: "ok",
      userId: existingUser.id,
      email: existingUser.email,
      name: existingUser.name,
      role: existingUser.role,
      tokenVersion: existingUser.tokenVersion,
    };
  }

  const created = await prisma.user.create({
    data: {
      name: identity.name.trim() || "District19 Member",
      email: normalizedEmail,
      emailVerified: identity.emailVerified,
      passwordHash: null,
      role: "CUSTOMER",
      avatar: identity.avatar || null,
      tokenVersion: 1,
      lastActiveAt: new Date(),
      lastLoginAt: new Date(),
      lastLoginMethod: identity.provider,
      oauthAccounts: {
        create: {
          provider: identity.provider,
          providerAccountId: identity.providerAccountId,
          email: normalizedEmail,
        },
      },
    },
  });

  if (created.emailVerified) {
    await claimGuestOrdersForUser(created.id, created.email, created.phone);
  }
  const welcomeEmail = buildWelcomeEmail({ name: created.name });
  await enqueueEmail({
    idempotencyKey: `welcome:${created.id}`,
    type: "WELCOME",
    category: "AUTH",
    priority: EMAIL_PRIORITY.AUTH,
    recipient: created.email,
    subject: welcomeEmail.subject,
    html: welcomeEmail.html,
    text: welcomeEmail.text,
    payloadMeta: { userId: created.id, provider: identity.provider },
    relatedEntity: "User",
    relatedEntityId: created.id,
  }).catch(() => {});
  await createAuditLog({
    actorId: created.id,
    actorEmail: created.email,
    actorRole: created.role,
    action: "CREATE",
    entity: "User",
    entityId: created.id,
    afterState: { provider: identity.provider },
    ipAddress: clientIp,
    userAgent,
  });

  return {
    status: "ok",
    userId: created.id,
    email: created.email,
    name: created.name,
    role: created.role,
    tokenVersion: created.tokenVersion,
  };
}

export function attachCustomerSessionCookie(
  response: NextResponse,
  user: { userId: string; email: string; name: string; role: string; tokenVersion: number },
  preSignedToken?: string
) {
  const token =
    preSignedToken ||
    signToken(
      {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
      "24h"
    );
  response.cookies.set("d19_token", token, getAuthCookieOptions(24 * 60 * 60));
  response.cookies.delete(OAUTH_STATE_COOKIE);
  response.cookies.delete(OAUTH_PENDING_EMAIL_COOKIE);
  return response;
}

export async function issueCustomerOAuthSession(
  response: NextResponse,
  user: { userId: string; email: string; name: string; role: string; tokenVersion: number },
  req: Request,
  provider: OAuthProvider
) {
  const { token } = await createAuthenticatedSession({
    user: {
      id: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion,
    },
    req,
    loginMethod: provider,
    maxAgeSeconds: 24 * 60 * 60,
  });
  return attachCustomerSessionCookie(response, user, token);
}
