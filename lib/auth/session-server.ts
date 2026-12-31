import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import {
  getAuthCookieOptions,
  isStaffOrAbove,
  signToken,
  verifyToken,
  type TokenPayload,
} from "@/lib/auth/jwt";
import { getClientIp } from "@/lib/auth/rate-limiter";

const ADMIN_INACTIVITY_MS = 8 * 60 * 60 * 1000;
const CUSTOMER_INACTIVITY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days inactivity timeout for customers

export async function getSessionPayload(req?: Request): Promise<TokenPayload | null> {
  let token: string | undefined;

  if (req) {
    const cookieHeader = req.headers.get("cookie") || "";
    const match = cookieHeader.match(/(?:^|;\s*)d19_token=([^;]+)/);
    token = match ? decodeURIComponent(match[1]) : undefined;
    if (!token) {
      const auth = req.headers.get("authorization");
      if (auth?.startsWith("Bearer ")) token = auth.slice(7).trim();
    }
  } else {
    token = cookies().get("d19_token")?.value;
  }

  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload || payload.type) return null;
  return payload;
}

export async function createAuthenticatedSession({
  user,
  req,
  loginMethod = "password",
  maxAgeSeconds = 7 * 24 * 60 * 60,
}: {
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    tokenVersion: number;
  };
  req?: Request;
  loginMethod?: string;
  maxAgeSeconds?: number;
}): Promise<{ token: string; jti: string; maxAgeSeconds: number }> {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + maxAgeSeconds * 1000);
  const ipAddress = req ? getClientIp(req) : null;
  const userAgent = req?.headers.get("user-agent")?.slice(0, 300) || null;

  try {
    await prisma.session.create({
      data: {
        userId: user.id,
        jti,
        ipAddress,
        userAgent,
        loginMethod,
        expiresAt,
      },
    });
  } catch (err) {
    console.warn("Session row persistence skipped:", err);
  }

  const token = signToken(
    {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion,
      jti,
    },
    maxAgeSeconds
  );

  return { token, jti, maxAgeSeconds };
}

export function attachSessionCookie(
  response: NextResponse,
  token: string,
  maxAgeSeconds: number = 24 * 60 * 60
) {
  response.cookies.set("d19_token", token, getAuthCookieOptions(maxAgeSeconds));
  return response;
}

export async function revokeSessionByJti(jti: string) {
  if (!jti) return;
  try {
    await prisma.session.updateMany({
      where: { jti, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } catch (err) {
    console.warn("Failed to revoke session by jti:", err);
  }
}

export async function revokeAllUserSessions(userId: string, exceptJti?: string) {
  try {
    await prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptJti ? { jti: { not: exceptJti } } : {}),
      },
      data: { revokedAt: new Date() },
    });
  } catch (err) {
    console.warn("Failed to revoke user sessions:", err);
  }
}

export async function getActiveSessionUser(req?: Request) {
  const payload = await getSessionPayload(req);
  if (!payload?.userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      phone: true,
      role: true,
      avatar: true,
      isActive: true,
      tokenVersion: true,
      twoFactorEnabled: true,
      lastActiveAt: true,
      lastLoginAt: true,
      lastLoginMethod: true,
      passwordHash: true,
    },
  });

  if (!user || !user.isActive) return null;
  if (payload.tokenVersion !== undefined && user.tokenVersion !== payload.tokenVersion) {
    return null;
  }

  const maxIdleMs = isStaffOrAbove(user.role) ? ADMIN_INACTIVITY_MS : CUSTOMER_INACTIVITY_MS;
  if (user.lastActiveAt && Date.now() - user.lastActiveAt.getTime() > maxIdleMs) {
    return null;
  }

  if (payload.jti) {
    try {
      const session = await prisma.session.findUnique({
        where: { jti: payload.jti },
        select: { id: true, userId: true, revokedAt: true, expiresAt: true, lastActiveAt: true },
      });
      if (!session || session.userId !== user.id || session.revokedAt || session.expiresAt <= new Date()) {
        return null;
      }
      if (Date.now() - session.lastActiveAt.getTime() > 60_000) {
        const refreshedExpiry = new Date(Date.now() + maxIdleMs);
        await prisma.session.update({
          where: { id: session.id },
          data: { lastActiveAt: new Date(), expiresAt: refreshedExpiry },
        });
        await prisma.user.update({
          where: { id: user.id },
          data: { lastActiveAt: new Date() },
        });
      }
    } catch {
      // Allow read fallback only if session query transiently unavailable
    }
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    phone: user.phone,
    role: user.role,
    avatar: user.avatar,
    isActive: user.isActive,
    tokenVersion: user.tokenVersion,
    twoFactorEnabled: user.twoFactorEnabled,
    lastLoginAt: user.lastLoginAt,
    lastLoginMethod: user.lastLoginMethod,
    hasPassword: Boolean(user.passwordHash),
    sessionJti: payload.jti || null,
  };
}
