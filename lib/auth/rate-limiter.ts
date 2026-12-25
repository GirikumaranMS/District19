import crypto from "crypto";
import prisma from "@/lib/db/prisma";

const MAX_IP_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Resolve client IP only from a trusted proxy header configured in env
 */
export function getClientIp(req: Request): string {
  const trustedHeader = (process.env.TRUSTED_PROXY_HEADER || "x-forwarded-for").toLowerCase();
  const raw = req.headers.get(trustedHeader);

  if (raw) {
    const firstIp = raw.split(",")[0].trim();
    if (firstIp) return firstIp;
  }

  // Fallback for local development or direct socket
  return "127.0.0.1";
}

/**
 * Resolve client session identifier for mobile CGNAT / shared-IP resilience.
 * Checks cookie `d19_session`, `d19_token`, header `x-session-id`, or device hash.
 */
export function getClientSessionId(req: Request): string {
  const cookieHeader = req.headers.get("cookie") || "";
  const sessionMatch = cookieHeader.match(/d19_session=([^;]+)/);
  if (sessionMatch) return decodeURIComponent(sessionMatch[1]).trim();

  const tokenMatch = cookieHeader.match(/d19_token=([^;]+)/);
  if (tokenMatch) return decodeURIComponent(tokenMatch[1]).slice(0, 32);

  const headerSession = req.headers.get("x-session-id");
  if (headerSession && headerSession.trim()) return headerSession.trim();

  // Deterministic fallback based on IP + User-Agent
  const ip = getClientIp(req);
  const ua = req.headers.get("user-agent") || "unknown-agent";
  return crypto.createHash("sha256").update(`${ip}:${ua}`).digest("hex").slice(0, 24);
}

export interface RateLimitStatus {
  isLocked: boolean;
  remainingAttempts: number;
  retryAfterSeconds?: number;
  progressiveDelaySeconds?: number;
  message?: string;
}

/**
 * Check rate limit for IP and email separately using PostgreSQL persistence.
 * Prevents email lockout DoS against the admin by applying IP-level hard lockouts
 * and email-level progressive throttling.
 */
function resolveIpKey(email: string, ip: string): string {
  const prefix = email.toLowerCase().trim().startsWith("admin:") ? "admin_ip:" : "ip:";
  return `${prefix}${ip.trim()}`;
}

export async function checkRateLimit(
  email: string,
  ip: string
): Promise<RateLimitStatus> {
  const now = new Date();
  const ipKey = resolveIpKey(email, ip);
  const emailKey = `email:${email.toLowerCase().trim()}`;

  try {
    // 1. Check IP rate limit in PostgreSQL
    const ipRecord = await prisma.rateLimitAttempt.findUnique({
      where: { key: ipKey },
    });

    if (ipRecord?.lockedUntil && ipRecord.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((ipRecord.lockedUntil.getTime() - now.getTime()) / 1000);
      return {
        isLocked: true,
        remainingAttempts: 0,
        retryAfterSeconds,
        message: `Too many failed login attempts from your network. Locked for ${Math.ceil(
          retryAfterSeconds / 60
        )} minute(s).`,
      };
    }

    // 2. Check Email rate limit in PostgreSQL
    const emailRecord = await prisma.rateLimitAttempt.findUnique({
      where: { key: emailKey },
    });

    // Check progressive delay on email to prevent brute-force without completely bricking legitimate owner
    let progressiveDelaySeconds = 0;
    if (emailRecord && emailRecord.attempts >= 3) {
      progressiveDelaySeconds = Math.min(10, (emailRecord.attempts - 2) * 2);
    }

    const currentAttempts = ipRecord?.attempts || 0;
    const remainingAttempts = Math.max(0, MAX_IP_ATTEMPTS - currentAttempts);

    return {
      isLocked: false,
      remainingAttempts,
      progressiveDelaySeconds,
    };
  } catch (err) {
    console.error("Postgres rate-limiter check error:", err);
    return { isLocked: false, remainingAttempts: MAX_IP_ATTEMPTS };
  }
}

/**
 * Record a failed login attempt in PostgreSQL for both IP and Email
 */
export async function recordFailedAttempt(
  email: string,
  ip: string
): Promise<RateLimitStatus> {
  const now = new Date();
  const windowStart = new Date(now.getTime() - WINDOW_MS);
  const ipKey = resolveIpKey(email, ip);
  const emailKey = `email:${email.toLowerCase().trim()}`;

  try {
    // 1. Upsert IP attempt in PostgreSQL
    const existingIp = await prisma.rateLimitAttempt.findUnique({ where: { key: ipKey } });
    let newIpAttempts = 1;

    if (existingIp) {
      if (existingIp.firstAttemptAt < windowStart) {
        // Window expired, reset counter
        newIpAttempts = 1;
      } else {
        newIpAttempts = existingIp.attempts + 1;
      }
    }

    const shouldLockIp = newIpAttempts >= MAX_IP_ATTEMPTS;
    const ipLockedUntil = shouldLockIp ? new Date(now.getTime() + WINDOW_MS) : null;

    await prisma.rateLimitAttempt.upsert({
      where: { key: ipKey },
      update: {
        attempts: newIpAttempts,
        firstAttemptAt: existingIp && existingIp.firstAttemptAt >= windowStart ? existingIp.firstAttemptAt : now,
        lockedUntil: ipLockedUntil,
      },
      create: {
        key: ipKey,
        type: "IP",
        attempts: 1,
        firstAttemptAt: now,
        lockedUntil: null,
      },
    });

    // 2. Upsert Email attempt in PostgreSQL (tracks count for progressive delay)
    const existingEmail = await prisma.rateLimitAttempt.findUnique({ where: { key: emailKey } });
    const newEmailAttempts = existingEmail && existingEmail.firstAttemptAt >= windowStart
      ? existingEmail.attempts + 1
      : 1;

    await prisma.rateLimitAttempt.upsert({
      where: { key: emailKey },
      update: {
        attempts: newEmailAttempts,
        firstAttemptAt: existingEmail && existingEmail.firstAttemptAt >= windowStart ? existingEmail.firstAttemptAt : now,
      },
      create: {
        key: emailKey,
        type: "EMAIL",
        attempts: 1,
        firstAttemptAt: now,
      },
    });

    if (shouldLockIp) {
      return {
        isLocked: true,
        remainingAttempts: 0,
        retryAfterSeconds: Math.ceil(WINDOW_MS / 1000),
        message: "Account is temporarily locked due to 5 consecutive failed login attempts. Please wait 15 minutes before retrying.",
      };
    }

    return {
      isLocked: false,
      remainingAttempts: Math.max(0, MAX_IP_ATTEMPTS - newIpAttempts),
      message: `Invalid credentials. ${Math.max(0, MAX_IP_ATTEMPTS - newIpAttempts)} attempt(s) remaining before network lockout.`,
    };
  } catch (err) {
    console.error("Postgres recordFailedAttempt error:", err);
    return {
      isLocked: false,
      remainingAttempts: 4,
      message: "Invalid credentials.",
    };
  }
}

/**
 * Reset failed attempts in PostgreSQL upon successful login or CLI unlock
 */
export async function resetFailedAttempts(email: string, ip?: string): Promise<void> {
  const emailKey = `email:${email.toLowerCase().trim()}`;
  try {
    await prisma.rateLimitAttempt.deleteMany({
      where: { key: emailKey },
    });

    if (ip) {
      const ipKey = resolveIpKey(email, ip);
      await prisma.rateLimitAttempt.deleteMany({
        where: { key: ipKey },
      });
    }

    // Also reset User record in DB
    await prisma.user.updateMany({
      where: { email: email.toLowerCase().trim() },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  } catch (err) {
    console.error("Postgres resetFailedAttempts error:", err);
  }
}

/**
 * Generic database-backed rate limit check for public API endpoints
 */
export async function checkEndpointRateLimit(
  key: string,
  maxAttempts: number = 5,
  windowMinutes: number = 10
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const now = new Date();
  const windowMs = windowMinutes * 60 * 1000;
  const windowStart = new Date(now.getTime() - windowMs);

  try {
    const record = await prisma.rateLimitAttempt.findUnique({ where: { key } });

    if (record?.lockedUntil && record.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000);
      return { allowed: false, retryAfterSeconds };
    }

    let attempts = 1;
    if (record) {
      if (record.firstAttemptAt < windowStart) {
        attempts = 1;
      } else {
        attempts = record.attempts + 1;
      }
    }

    const isLocked = attempts > maxAttempts;
    const lockedUntil = isLocked ? new Date(now.getTime() + windowMs) : null;

    await prisma.rateLimitAttempt.upsert({
      where: { key },
      update: {
        attempts,
        firstAttemptAt: record && record.firstAttemptAt >= windowStart ? record.firstAttemptAt : now,
        lockedUntil,
      },
      create: {
        key,
        type: key.startsWith("ip:") ? "IP" : "ENDPOINT",
        attempts: 1,
        firstAttemptAt: now,
        lockedUntil: null,
      },
    });

    if (isLocked) {
      return { allowed: false, retryAfterSeconds: Math.ceil(windowMs / 1000) };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch (err) {
    console.error("Endpoint rate limit error:", err);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}
