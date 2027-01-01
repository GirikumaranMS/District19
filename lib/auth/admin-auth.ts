import crypto from "crypto";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { getClientIp } from "@/lib/auth/rate-limiter";

export type AdminRole = "ADMIN" | "MANAGER";

export const ADMIN_COOKIE_NAME = "d19_admin_token";
export const ADMIN_SETUP_COOKIE_NAME = "d19_admin_2fa_setup";
export const ADMIN_JWT_SCOPE = "district19_admin";
export const ADMIN_IDLE_TIMEOUT_SECONDS = 8 * 60 * 60; // 8 hours inactivity timeout

export const ADMIN_ROLE_HIERARCHY: Record<AdminRole, number> = {
  ADMIN: 2,
  MANAGER: 1,
};

export interface AdminTokenPayload {
  adminUserId: string;
  email: string;
  name: string;
  role: AdminRole;
  tokenVersion: number;
  jti: string;
  scope: typeof ADMIN_JWT_SCOPE;
}

export interface AdminSetupTokenPayload {
  purpose: "admin_2fa_setup";
  adminUserId: string;
  secret: string;
  recoveryCodes: string[];
}

export function getAdminJwtSecret(): string {
  const raw =
    process.env.ADMIN_JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!raw || raw.trim().length < 32)) {
    throw new Error(
      "FATAL: ADMIN_JWT_SECRET (or NEXTAUTH_SECRET) must be at least 32 characters in production."
    );
  }
  return raw?.trim() || "district19-admin-panel-jwt-secret-dev-only-2027-fallback";
}

function getAdminAesKey(): Buffer {
  const raw =
    process.env.ADMIN_ENCRYPTION_KEY ||
    process.env.ENCRYPTION_KEY ||
    process.env.ADMIN_JWT_SECRET ||
    process.env.NEXTAUTH_SECRET;
  if (process.env.NODE_ENV === "production" && (!raw || raw.trim().length < 32)) {
    throw new Error(
      "FATAL: ADMIN_ENCRYPTION_KEY or ENCRYPTION_KEY (>= 32 chars) is required in production."
    );
  }
  const source =
    raw?.trim() || "district19-aes256-gcm-master-key-2026-safe-dev-do-not-use-in-prod";
  return crypto.createHash("sha256").update(source).digest();
}

export function encryptAdminSecret(plaintext: string): string {
  if (!plaintext) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getAdminAesKey(), iv);
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`;
}

export function decryptAdminSecret(encrypted: string): string {
  if (!encrypted) return "";
  const parts = encrypted.split(":");
  if (parts.length !== 3) return encrypted;
  const [ivHex, tagHex, contentHex] = parts;
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getAdminAesKey(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  let decrypted = decipher.update(contentHex, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

export function hasAdminRole(userRole: string, requiredRole: AdminRole): boolean {
  const actual = ADMIN_ROLE_HIERARCHY[userRole as AdminRole] || 0;
  const needed = ADMIN_ROLE_HIERARCHY[requiredRole] || 99;
  return actual >= needed;
}

export function signAdminJwt(
  payload: Omit<AdminTokenPayload, "scope">,
  expiresInSeconds = ADMIN_IDLE_TIMEOUT_SECONDS
): string {
  return jwt.sign(
    { ...payload, scope: ADMIN_JWT_SCOPE },
    getAdminJwtSecret(),
    { expiresIn: expiresInSeconds }
  );
}

export function verifyAdminJwt(token: string): AdminTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getAdminJwtSecret()) as Partial<AdminTokenPayload>;
    if (
      !decoded ||
      decoded.scope !== ADMIN_JWT_SCOPE ||
      !decoded.adminUserId ||
      !decoded.jti ||
      !decoded.role ||
      !hasAdminRole(decoded.role, "MANAGER")
    ) {
      return null;
    }
    return decoded as AdminTokenPayload;
  } catch {
    return null;
  }
}

export function signAdminSetupToken(payload: Omit<AdminSetupTokenPayload, "purpose">): string {
  return jwt.sign(
    { ...payload, purpose: "admin_2fa_setup" },
    getAdminJwtSecret(),
    { expiresIn: "10m" }
  );
}

export function verifyAdminSetupToken(token: string): AdminSetupTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getAdminJwtSecret()) as Partial<AdminSetupTokenPayload>;
    if (
      !decoded ||
      decoded.purpose !== "admin_2fa_setup" ||
      !decoded.adminUserId ||
      !decoded.secret ||
      !Array.isArray(decoded.recoveryCodes)
    ) {
      return null;
    }
    return decoded as AdminSetupTokenPayload;
  } catch {
    return null;
  }
}

export function extractAdminCookieFromRequest(
  req?: Request,
  cookieName = ADMIN_COOKIE_NAME
): string | undefined {
  if (req) {
    const header = req.headers.get("cookie") || "";
    const escaped = cookieName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = header.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
    if (match) return decodeURIComponent(match[1]);

    if (cookieName === ADMIN_COOKIE_NAME) {
      const authHeader = req.headers.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        return authHeader.slice(7).trim();
      }
    }
    return undefined;
  }
  try {
    return cookies().get(cookieName)?.value;
  } catch {
    return undefined;
  }
}

export interface ActiveAdminSessionUser {
  id: string;
  adminUserId: string;
  name: string;
  email: string;
  phone: string | null;
  role: AdminRole;
  status: string;
  twoFactorEnabled: boolean;
  tokenVersion: number;
  sessionId: string;
  jti: string;
  lastLoginAt: Date | null;
  lastLoginMethod: string | null;
}

export async function getActiveAdminSession(req?: Request): Promise<{
  user: ActiveAdminSessionUser | null;
  reason?: "missing" | "invalid" | "disabled" | "idle_timeout" | "revoked";
}> {
  const token = extractAdminCookieFromRequest(req, ADMIN_COOKIE_NAME);
  if (!token) return { user: null, reason: "missing" };

  const payload = verifyAdminJwt(token);
  if (!payload) return { user: null, reason: "invalid" };

  try {
    const session = await prisma.adminSession.findUnique({
      where: { jti: payload.jti },
      include: { adminUser: true },
    });

    if (!session || !session.adminUser) {
      return { user: null, reason: "revoked" };
    }
    const admin = session.adminUser;

    if (admin.deletedAt || !admin.isActive || admin.status !== "ACTIVE") {
      return { user: null, reason: "disabled" };
    }
    if (!hasAdminRole(admin.role, "MANAGER")) {
      return { user: null, reason: "revoked" };
    }
    if (session.revokedAt || admin.tokenVersion !== payload.tokenVersion) {
      return { user: null, reason: "revoked" };
    }

    const now = new Date();
    const idleMs = now.getTime() - session.lastActiveAt.getTime();
    if (idleMs > ADMIN_IDLE_TIMEOUT_SECONDS * 1000 || session.expiresAt <= now) {
      await prisma.adminSession
        .update({ where: { id: session.id }, data: { revokedAt: now } })
        .catch(() => {});
      return { user: null, reason: "idle_timeout" };
    }

    if (idleMs > 60_000) {
      const nextExpires = new Date(now.getTime() + ADMIN_IDLE_TIMEOUT_SECONDS * 1000);
      await prisma.adminSession
        .update({
          where: { id: session.id },
          data: { lastActiveAt: now, expiresAt: nextExpires },
        })
        .catch(() => {});
      await prisma.adminUser
        .update({ where: { id: admin.id }, data: { lastActiveAt: now } })
        .catch(() => {});
    }

    return {
      user: {
        id: admin.id,
        adminUserId: admin.id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        role: admin.role as AdminRole,
        status: admin.status,
        twoFactorEnabled: admin.twoFactorEnabled,
        tokenVersion: admin.tokenVersion,
        sessionId: session.id,
        jti: session.jti,
        lastLoginAt: admin.lastLoginAt,
        lastLoginMethod: admin.lastLoginMethod,
      },
    };
  } catch (err) {
    console.error("[admin-auth] Session validation error:", err);
    return { user: null, reason: "invalid" };
  }
}

export async function createAdminSession(params: {
  adminUser: {
    id: string;
    email: string;
    name: string;
    role: string;
    tokenVersion: number;
  };
  req?: Request;
  loginMethod?: string;
}): Promise<{ token: string; jti: string }> {
  const jti = crypto.randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ADMIN_IDLE_TIMEOUT_SECONDS * 1000);
  const ipAddress = params.req ? getClientIp(params.req) : null;
  const userAgent = params.req?.headers.get("user-agent")?.slice(0, 300) || null;

  await prisma.adminSession.create({
    data: {
      adminUserId: params.adminUser.id,
      jti,
      ipAddress,
      userAgent,
      loginMethod: params.loginMethod || "password",
      lastActiveAt: now,
      expiresAt,
    },
  });

  const token = signAdminJwt(
    {
      adminUserId: params.adminUser.id,
      email: params.adminUser.email,
      name: params.adminUser.name,
      role: (params.adminUser.role as AdminRole) || "MANAGER",
      tokenVersion: params.adminUser.tokenVersion,
      jti,
    },
    ADMIN_IDLE_TIMEOUT_SECONDS
  );

  return { token, jti };
}

export function attachAdminSessionCookie(res: NextResponse, token: string): NextResponse {
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_IDLE_TIMEOUT_SECONDS,
  });
  return res;
}

export function clearAdminSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export async function revokeAllAdminSessions(adminUserId: string, exceptJti?: string) {
  await prisma.adminSession
    .updateMany({
      where: {
        adminUserId,
        revokedAt: null,
        ...(exceptJti ? { jti: { not: exceptJti } } : {}),
      },
      data: { revokedAt: new Date() },
    })
    .catch(() => {});
}

export async function requireAdminRole(
  requiredRole: AdminRole,
  req: Request
): Promise<
  | { user: ActiveAdminSessionUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const { user, reason } = await getActiveAdminSession(req);
  if (!user) {
    const res = NextResponse.json(
      {
        error:
          reason === "disabled"
            ? "Account disabled or removed. Access revoked."
            : "Unauthorized: Admin authentication required",
        code: reason === "disabled" ? "USER_DEACTIVATED" : "UNAUTHORIZED",
      },
      { status: reason === "disabled" ? 403 : 401 }
    );
    clearAdminSessionCookie(res);
    return { errorResponse: res };
  }

  if (!hasAdminRole(user.role, requiredRole)) {
    return {
      errorResponse: NextResponse.json(
        {
          error: `Forbidden: Role '${user.role}' cannot perform '${requiredRole}' action.`,
          code: "FORBIDDEN",
          requiredRole,
          currentRole: user.role,
        },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export async function requireManagerAccess(req: Request) {
  return requireAdminRole("MANAGER", req);
}

export async function requireAdminOnly(req: Request) {
  return requireAdminRole("ADMIN", req);
}

export function hashAdminInviteToken(plainToken: string): string {
  return crypto.createHash("sha256").update(plainToken.trim()).digest("hex");
}

export function generatePlainAdminInviteToken(): { plain: string; hash: string } {
  const plain = crypto.randomBytes(32).toString("hex");
  return { plain, hash: hashAdminInviteToken(plain) };
}
