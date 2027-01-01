import crypto from "crypto";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { getClientIp } from "@/lib/auth/rate-limiter";
import { recordTechLog } from "@/lib/tech/logs";

export type TechRole = "DEVELOPER" | "VIEWER";

export const TECH_COOKIE_NAME = "d19_tech_token";
export const TECH_SETUP_COOKIE_NAME = "d19_tech_2fa_setup";
export const TECH_JWT_SCOPE = "district19_tech";
export const TECH_IDLE_TIMEOUT_SECONDS = 30 * 60; // 30-minute idle timeout
export const TECH_SESSION_MAX_SECONDS = 12 * 60 * 60; // 12-hour hard cap
const TECH_LOCK_THRESHOLD = 5;
const TECH_LOCK_WINDOW_MS = 15 * 60 * 1000;

export const TECH_ROLE_HIERARCHY: Record<TechRole, number> = {
  DEVELOPER: 2,
  VIEWER: 1,
};

export interface TechTokenPayload {
  techUserId: string;
  email: string;
  name: string;
  role: TechRole;
  tokenVersion: number;
  jti: string;
  scope: typeof TECH_JWT_SCOPE;
}

export interface TechSetupTokenPayload {
  purpose: "tech_2fa_enroll";
  techUserId: string;
  secret: string;
  recoveryCodes: string[];
}

function getTechJwtSecret(): string {
  const raw =
    process.env.TECH_JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!raw || raw.trim().length < 32)) {
    throw new Error(
      "FATAL: TECH_JWT_SECRET (or NEXTAUTH_SECRET) must be >= 32 chars in production."
    );
  }
  return raw?.trim() || "district19-tech-console-jwt-secret-dev-only-2027-fallback";
}

function getTechAesKey(): Buffer {
  const raw =
    process.env.TECH_ENCRYPTION_KEY ||
    process.env.ENCRYPTION_KEY ||
    process.env.TECH_JWT_SECRET ||
    process.env.NEXTAUTH_SECRET;
  if (process.env.NODE_ENV === "production" && (!raw || raw.trim().length < 32)) {
    throw new Error(
      "FATAL: TECH_ENCRYPTION_KEY or ENCRYPTION_KEY (>= 32 chars) is required in production."
    );
  }
  const source =
    raw?.trim() || "district19-tech-aes256-gcm-dev-master-key-2027-fallback";
  return crypto.createHash("sha256").update(source).digest();
}

export function encryptTechSecret(plaintext: string): string {
  if (!plaintext) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getTechAesKey(), iv);
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`;
}

export function decryptTechSecret(ciphertext: string): string {
  if (!ciphertext) return "";
  const parts = ciphertext.split(":");
  if (parts.length !== 3) return ciphertext;
  const [ivHex, tagHex, contentHex] = parts;
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getTechAesKey(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  let decrypted = decipher.update(contentHex, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

export function hasTechRole(userRole: string, requiredRole: TechRole): boolean {
  const actual = TECH_ROLE_HIERARCHY[userRole as TechRole] || 0;
  const needed = TECH_ROLE_HIERARCHY[requiredRole] || 99;
  return actual >= needed;
}

export function signTechJwt(
  payload: Omit<TechTokenPayload, "scope">,
  expiresInSeconds = TECH_IDLE_TIMEOUT_SECONDS
): string {
  return jwt.sign(
    { ...payload, scope: TECH_JWT_SCOPE },
    getTechJwtSecret(),
    { expiresIn: expiresInSeconds }
  );
}

export function verifyTechJwt(token: string): TechTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getTechJwtSecret()) as Partial<TechTokenPayload>;
    if (
      !decoded ||
      decoded.scope !== TECH_JWT_SCOPE ||
      !decoded.techUserId ||
      !decoded.jti ||
      !decoded.role ||
      !hasTechRole(decoded.role, "VIEWER")
    ) {
      return null;
    }
    return decoded as TechTokenPayload;
  } catch {
    return null;
  }
}

export function signTechSetupToken(payload: Omit<TechSetupTokenPayload, "purpose">): string {
  return jwt.sign(
    { ...payload, purpose: "tech_2fa_enroll" },
    getTechJwtSecret(),
    { expiresIn: "10m" }
  );
}

export function verifyTechSetupToken(token: string): TechSetupTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getTechJwtSecret()) as Partial<TechSetupTokenPayload>;
    if (
      !decoded ||
      decoded.purpose !== "tech_2fa_enroll" ||
      !decoded.techUserId ||
      !decoded.secret ||
      !Array.isArray(decoded.recoveryCodes)
    ) {
      return null;
    }
    return decoded as TechSetupTokenPayload;
  } catch {
    return null;
  }
}

export function extractTechCookieFromRequest(
  req?: Request,
  cookieName = TECH_COOKIE_NAME
): string | undefined {
  if (req) {
    const header = req.headers.get("cookie") || "";
    const escaped = cookieName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = header.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
    return match ? decodeURIComponent(match[1]) : undefined;
  }
  try {
    return cookies().get(cookieName)?.value;
  } catch {
    return undefined;
  }
}

export interface ActiveTechSessionUser {
  id: string;
  name: string;
  email: string;
  role: TechRole;
  twoFactorEnabled: boolean;
  tokenVersion: number;
  sessionId: string;
  jti: string;
  lastActiveAt: Date;
  expiresAt: Date;
  remainingRecoveryCodes: number;
}

export async function getActiveTechSession(
  req?: Request
): Promise<{
  user: ActiveTechSessionUser | null;
  reason?: "missing" | "invalid" | "idle_timeout" | "revoked";
}> {
  const token = extractTechCookieFromRequest(req, TECH_COOKIE_NAME);
  if (!token) return { user: null, reason: "missing" };

  const payload = verifyTechJwt(token);
  if (!payload) return { user: null, reason: "invalid" };

  try {
    const session = await prisma.techSession.findUnique({
      where: { jti: payload.jti },
      include: { techUser: true },
    });

    if (!session || !session.techUser || !session.techUser.isActive) {
      return { user: null, reason: "revoked" };
    }
    if (session.revokedAt) {
      return { user: null, reason: "revoked" };
    }
    if (session.techUser.tokenVersion !== payload.tokenVersion) {
      return { user: null, reason: "revoked" };
    }

    const now = new Date();
    const idleMs = now.getTime() - session.lastActiveAt.getTime();
    if (idleMs > TECH_IDLE_TIMEOUT_SECONDS * 1000 || session.expiresAt <= now) {
      await prisma.techSession
        .update({
          where: { id: session.id },
          data: { revokedAt: now },
        })
        .catch(() => {});
      return { user: null, reason: "idle_timeout" };
    }

    // Slide idle window in DB cleanly when >= 60s elapsed since last touch
    let effectiveLastActive = session.lastActiveAt;
    let effectiveExpires = session.expiresAt;
    if (idleMs > 60_000) {
      const hardCap = new Date(
        session.createdAt.getTime() + TECH_SESSION_MAX_SECONDS * 1000
      );
      const nextExpires = new Date(
        Math.min(now.getTime() + TECH_IDLE_TIMEOUT_SECONDS * 1000, hardCap.getTime())
      );
      await prisma.techSession
        .update({
          where: { id: session.id },
          data: { lastActiveAt: now, expiresAt: nextExpires },
        })
        .catch(() => {});
      effectiveLastActive = now;
      effectiveExpires = nextExpires;
    }

    let remainingRecoveryCodes = 0;
    if (session.techUser.recoveryCodes) {
      try {
        const parsed = JSON.parse(session.techUser.recoveryCodes) as Array<{ used?: boolean }>;
        if (Array.isArray(parsed)) {
          remainingRecoveryCodes = parsed.filter((c) => !c.used).length;
        }
      } catch {
        remainingRecoveryCodes = 0;
      }
    }

    return {
      user: {
        id: session.techUser.id,
        name: session.techUser.name,
        email: session.techUser.email,
        role: (session.techUser.role as TechRole) || "VIEWER",
        twoFactorEnabled: session.techUser.twoFactorEnabled,
        tokenVersion: session.techUser.tokenVersion,
        sessionId: session.id,
        jti: session.jti,
        lastActiveAt: effectiveLastActive,
        expiresAt: effectiveExpires,
        remainingRecoveryCodes,
      },
    };
  } catch (err) {
    console.error("[tech/auth] Session validation failed:", err);
    return { user: null, reason: "invalid" };
  }
}

export async function createTechSession(params: {
  techUser: {
    id: string;
    email: string;
    name: string;
    role: string;
    tokenVersion: number;
  };
  req: Request;
}): Promise<{ token: string; jti: string; expiresAt: Date }> {
  const jti = crypto.randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + TECH_IDLE_TIMEOUT_SECONDS * 1000);
  const ipAddress = getClientIp(params.req);
  const userAgent = (params.req.headers.get("user-agent") || "Unknown").slice(0, 255);

  await prisma.techSession.create({
    data: {
      techUserId: params.techUser.id,
      jti,
      ipAddress,
      userAgent,
      lastActiveAt: now,
      expiresAt,
    },
  });

  const token = signTechJwt(
    {
      techUserId: params.techUser.id,
      email: params.techUser.email,
      name: params.techUser.name,
      role: (params.techUser.role as TechRole) || "VIEWER",
      tokenVersion: params.techUser.tokenVersion,
      jti,
    },
    TECH_SESSION_MAX_SECONDS
  );

  return { token, jti, expiresAt };
}

export function attachTechSessionCookie(res: NextResponse, token: string): NextResponse {
  res.cookies.set(TECH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TECH_SESSION_MAX_SECONDS,
  });
  return res;
}

export function clearTechSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(TECH_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export async function requireTechRole(
  requiredRole: TechRole,
  req: Request
): Promise<
  | { user: ActiveTechSessionUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const { user, reason } = await getActiveTechSession(req);
  if (!user) {
    const res = NextResponse.json(
      {
        message:
          reason === "idle_timeout"
            ? "Session expired after 30 minutes of inactivity."
            : "Developer console authentication required.",
        code: reason === "idle_timeout" ? "IDLE_TIMEOUT" : "UNAUTHENTICATED",
      },
      { status: 401 }
    );
    clearTechSessionCookie(res);
    return { user: null, errorResponse: res };
  }

  if (!hasTechRole(user.role, requiredRole)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        {
          message: "Forbidden: Developer role required for this action (Viewer is read-only).",
          code: "FORBIDDEN",
        },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}

// ── Tech Login Lockout (separate keys from customer/admin auth) ───────────

export async function checkTechLockout(email: string, ip: string): Promise<{
  isLocked: boolean;
  retryAfterSeconds?: number;
  message?: string;
}> {
  const now = new Date();
  const cleanEmail = email.toLowerCase().trim();
  const ipKey = `tech_ip:${ip.trim()}`;
  const emailKey = `tech_email:${cleanEmail}`;

  try {
    const [ipRec, emailRec, techUser] = await Promise.all([
      prisma.rateLimitAttempt.findUnique({ where: { key: ipKey } }),
      prisma.rateLimitAttempt.findUnique({ where: { key: emailKey } }),
      prisma.techUser.findUnique({
        where: { email: cleanEmail },
        select: { lockedUntil: true },
      }),
    ]);

    const lockDates = [
      ipRec?.lockedUntil,
      emailRec?.lockedUntil,
      techUser?.lockedUntil,
    ].filter((d): d is Date => Boolean(d && d > now));

    if (lockDates.length > 0) {
      const latestLock = lockDates.reduce((a, b) => (a > b ? a : b));
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((latestLock.getTime() - now.getTime()) / 1000)
      );
      return {
        isLocked: true,
        retryAfterSeconds,
        message: `Too many failed authentication attempts. Locked for ${Math.ceil(
          retryAfterSeconds / 60
        )} minute(s).`,
      };
    }

    return { isLocked: false };
  } catch {
    return { isLocked: false };
  }
}

export async function recordTechFailedAttempt(email: string, ip: string): Promise<{
  isLocked: boolean;
  retryAfterSeconds?: number;
}> {
  const now = new Date();
  const windowStart = new Date(now.getTime() - TECH_LOCK_WINDOW_MS);
  const cleanEmail = email.toLowerCase().trim();
  const ipKey = `tech_ip:${ip.trim()}`;
  const emailKey = `tech_email:${cleanEmail}`;

  let shouldLock = false;
  try {
    for (const [key, type] of [
      [ipKey, "IP"],
      [emailKey, "EMAIL"],
    ] as const) {
      const existing = await prisma.rateLimitAttempt.findUnique({ where: { key } });
      const nextCount =
        existing && existing.firstAttemptAt >= windowStart ? existing.attempts + 1 : 1;
      const locked = nextCount >= TECH_LOCK_THRESHOLD;
      if (locked) shouldLock = true;
      await prisma.rateLimitAttempt.upsert({
        where: { key },
        update: {
          attempts: nextCount,
          firstAttemptAt:
            existing && existing.firstAttemptAt >= windowStart ? existing.firstAttemptAt : now,
          lockedUntil: locked ? new Date(now.getTime() + TECH_LOCK_WINDOW_MS) : null,
        },
        create: {
          key,
          type,
          attempts: 1,
          firstAttemptAt: now,
          lockedUntil: null,
        },
      });
    }

    const user = await prisma.techUser.findUnique({
      where: { email: cleanEmail },
      select: { id: true, failedLoginAttempts: true },
    });
    if (user) {
      const nextUserFails = user.failedLoginAttempts + 1;
      const userLocked = nextUserFails >= TECH_LOCK_THRESHOLD;
      if (userLocked) shouldLock = true;
      await prisma.techUser.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextUserFails,
          lockedUntil: userLocked ? new Date(now.getTime() + TECH_LOCK_WINDOW_MS) : null,
        },
      });
    }

    await recordTechLog({
      level: "SECURITY",
      category: "auth",
      message: shouldLock
        ? "Tech portal login lockout triggered after 5 failed attempts"
        : "Tech portal authentication failure",
      ip,
      actorEmail: cleanEmail,
      metadata: { portal: "tech", locked: shouldLock },
    });
  } catch (err) {
    console.error("[tech/auth] Failed recording failed attempt:", err);
  }

  return {
    isLocked: shouldLock,
    retryAfterSeconds: shouldLock ? Math.ceil(TECH_LOCK_WINDOW_MS / 1000) : undefined,
  };
}

export async function resetTechLockout(email: string, ip: string): Promise<void> {
  const cleanEmail = email.toLowerCase().trim();
  try {
    await prisma.rateLimitAttempt.deleteMany({
      where: { key: { in: [`tech_ip:${ip.trim()}`, `tech_email:${cleanEmail}`] } },
    });
    await prisma.techUser.updateMany({
      where: { email: cleanEmail },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  } catch {
    // ignore
  }
}

export function validateTechPasswordStrength(password: string): string | null {
  if (!password || password.length < 12) {
    return "Password must be at least 12 characters long.";
  }
  if (!/[A-Z]/.test(password)) return "Password must contain at least one uppercase letter.";
  if (!/[a-z]/.test(password)) return "Password must contain at least one lowercase letter.";
  if (!/\d/.test(password)) return "Password must contain at least one digit.";
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Password must contain at least one symbol.";
  }
  return null;
}
