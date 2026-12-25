import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// Strong secret validation: fail-fast in production
const rawSecret = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;
if (process.env.NODE_ENV === "production" && (!rawSecret || rawSecret.length < 32)) {
  throw new Error("FATAL: NEXTAUTH_SECRET must be set and contain at least 32 characters in production.");
}
const JWT_SECRET = rawSecret || "district19-streetwear-super-secret-jwt-key-2026-fallback-dev";

export type UserRole = "SUPER_ADMIN" | "MANAGER" | "STAFF" | "CUSTOMER";
export type Role = UserRole;

export interface TokenPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
  tokenVersion?: number;
  jti?: string;
  type?: string;
}

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  SUPER_ADMIN: 4,
  MANAGER: 3,
  STAFF: 2,
  CUSTOMER: 1,
};

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Sign JWT token with short expiry (default 24h for customers, 8h for admin sessions)
 */
export function signToken(payload: TokenPayload, expiresIn: string | number = "24h"): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: expiresIn as any });
}

/**
 * Safely verify token and extract payload
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}

/**
 * Server-side RBAC authorization verification
 */
export function hasRequiredRole(userRole: string, requiredRole: UserRole): boolean {
  const userLevel = ROLE_HIERARCHY[userRole as UserRole] || 0;
  const requiredLevel = ROLE_HIERARCHY[requiredRole] || 0;
  return userLevel >= requiredLevel;
}

export function isStaffOrAbove(role: string): boolean {
  return hasRequiredRole(role, "STAFF");
}

export function isManagerOrAbove(role: string): boolean {
  return hasRequiredRole(role, "MANAGER");
}

export function isSuperAdmin(role: string): boolean {
  return hasRequiredRole(role, "SUPER_ADMIN");
}

/**
 * Standard hardened cookie configuration
 */
export function getAuthCookieOptions(maxAgeSeconds: number = 60 * 60 * 24) {
  const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    domain: cookieDomain,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
