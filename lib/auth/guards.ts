import { NextResponse } from "next/server";
import { verifyToken, UserRole, hasRequiredRole, isStaffOrAbove, TokenPayload, Role } from "@/lib/auth/jwt";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import prisma from "@/lib/db/prisma";

export interface AuthenticatedUser extends TokenPayload {
  tokenVersion?: number;
  jti?: string;
}

export type AuthResult =
  | { user: AuthenticatedUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse };

const ADMIN_INACTIVITY_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours inactivity timeout for staff/admin
const CUSTOMER_INACTIVITY_TIMEOUT_MS = 7 * 24 * 60 * 60 * 1000; // 7 days inactivity sliding session for customers

/**
 * Server-side API Route Authorization Guard
 * Validates session token, then re-checks the live user record in PostgreSQL:
 * 1. Checks account active status (disabled users lose access immediately).
 * 2. Checks tokenVersion (server-side session invalidation/logout).
 * 3. Checks live database role (demoted users lose access immediately).
 * 4. Checks 8-hour inactivity sliding window and updates lastActiveAt.
 */
export async function requireAuth(
  req: Request,
  requiredRole: UserRole = "CUSTOMER"
): Promise<AuthResult> {
  const cookieHeader = req.headers.get("cookie") || "";
  let token: string | null = null;

  // 1. Try reading d19_token from cookies
  const cookieMatch = cookieHeader.match(/d19_token=([^;]+)/);
  if (cookieMatch) {
    token = decodeURIComponent(cookieMatch[1]);
  }

  // 2. Fallback to Authorization: Bearer <token>
  if (!token) {
    const authHeader = req.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }
  }

  if (!token) {
    const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
    if (supabaseUser) {
      if (!supabaseUser.isActive) {
        return {
          errorResponse: NextResponse.json(
            { error: "Forbidden: Account has been deactivated.", code: "USER_DEACTIVATED" },
            { status: 403 }
          ),
        };
      }
      const liveRole = supabaseUser.role as Role;
      if (!hasRequiredRole(liveRole, requiredRole)) {
        return {
          errorResponse: NextResponse.json(
            {
              error: `Forbidden: Current account role '${liveRole}' lacks required '${requiredRole}' permission.`,
              code: "FORBIDDEN",
              requiredRole,
              currentRole: liveRole,
            },
            { status: 403 }
          ),
        };
      }
      return {
        user: {
          userId: supabaseUser.id,
          email: supabaseUser.email,
          name: supabaseUser.name,
          role: supabaseUser.role,
          tokenVersion: supabaseUser.tokenVersion,
        },
      };
    }

    return {
      errorResponse: NextResponse.json(
        {
          error: "Unauthorized: Missing authentication credentials",
          code: "UNAUTHORIZED",
        },
        { status: 401 }
      ),
    };
  }

  const payload = verifyToken(token);
  if (!payload || payload.type) {
    return {
      errorResponse: NextResponse.json(
        {
          error: "Unauthorized: Invalid or expired session token",
          code: "INVALID_TOKEN",
        },
        { status: 401 }
      ),
    };
  }

  // 3. Live Database Verification: Re-check user existence, active status, role, and tokenVersion
  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        tokenVersion: true,
        lastActiveAt: true,
        twoFactorEnabled: true,
      },
    });

    if (!dbUser) {
      return {
        errorResponse: NextResponse.json(
          { error: "Unauthorized: Account no longer exists", code: "USER_NOT_FOUND" },
          { status: 401 }
        ),
      };
    }

    // Immediate block for deactivated/disabled users
    if (!dbUser.isActive) {
      return {
        errorResponse: NextResponse.json(
          { error: "Forbidden: Account has been deactivated. Please contact support.", code: "USER_DEACTIVATED" },
          { status: 403 }
        ),
      };
    }

    // Immediate block for revoked tokens (e.g. after logout or password reset)
    if (payload.tokenVersion !== undefined && dbUser.tokenVersion !== payload.tokenVersion) {
      return {
        errorResponse: NextResponse.json(
          { error: "Unauthorized: Session has been revoked. Please sign in again.", code: "SESSION_REVOKED" },
          { status: 401 }
        ),
      };
    }

    // Per-device session check when jti claim is present
    if (payload.jti) {
      const dbSession = await prisma.session.findUnique({
        where: { jti: payload.jti },
        select: { id: true, userId: true, revokedAt: true, expiresAt: true, lastActiveAt: true },
      });
      if (
        !dbSession ||
        dbSession.userId !== dbUser.id ||
        dbSession.revokedAt ||
        dbSession.expiresAt <= new Date()
      ) {
        return {
          errorResponse: NextResponse.json(
            { error: "Unauthorized: Device session has been revoked. Please sign in again.", code: "SESSION_REVOKED" },
            { status: 401 }
          ),
        };
      }
      if (Date.now() - dbSession.lastActiveAt.getTime() > 60_000) {
        const maxIdleMs = isStaffOrAbove(dbUser.role)
          ? ADMIN_INACTIVITY_TIMEOUT_MS
          : CUSTOMER_INACTIVITY_TIMEOUT_MS;
        await prisma.session.update({
          where: { id: dbSession.id },
          data: {
            lastActiveAt: new Date(),
            expiresAt: new Date(Date.now() + maxIdleMs),
          },
        });
      }
    }

    // Inactivity sliding window check (8h staff/admin, 24h customer)
    const now = Date.now();
    const maxIdleMs = isStaffOrAbove(dbUser.role)
      ? ADMIN_INACTIVITY_TIMEOUT_MS
      : CUSTOMER_INACTIVITY_TIMEOUT_MS;
    if (dbUser.lastActiveAt && now - dbUser.lastActiveAt.getTime() > maxIdleMs) {
      return {
        errorResponse: NextResponse.json(
          { error: "Unauthorized: Session expired due to inactivity.", code: "SESSION_TIMED_OUT" },
          { status: 401 }
        ),
      };
    }

    // Update lastActiveAt timestamp in background (sliding session)
    await prisma.user.update({
      where: { id: dbUser.id },
      data: { lastActiveAt: new Date() },
    });

    // Real-time Database Role Check: prevents demoted users from exploiting old tokens
    const liveRole = dbUser.role as Role;
    if (!hasRequiredRole(liveRole, requiredRole)) {
      return {
        errorResponse: NextResponse.json(
          {
            error: `Forbidden: Current account role '${liveRole}' lacks required '${requiredRole}' permission.`,
            code: "FORBIDDEN",
            requiredRole,
            currentRole: liveRole,
          },
          { status: 403 }
        ),
      };
    }

    return {
      user: {
        userId: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        role: dbUser.role,
        tokenVersion: dbUser.tokenVersion,
        jti: payload.jti,
      },
    };
  } catch (err) {
    console.error("requireAuth database check error:", err);
    return {
      errorResponse: NextResponse.json(
        { error: "Internal server error verifying session authorization", code: "AUTH_CHECK_FAILED" },
        { status: 500 }
      ),
    };
  }
}

export async function requireStaff(req: Request): Promise<AuthResult> {
  return requireAuth(req, "STAFF");
}

export async function requireManager(req: Request): Promise<AuthResult> {
  return requireAuth(req, "MANAGER");
}

export async function requireSuperAdmin(req: Request): Promise<AuthResult> {
  return requireAuth(req, "SUPER_ADMIN");
}
