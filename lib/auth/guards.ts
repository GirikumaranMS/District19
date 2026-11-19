import { NextResponse } from "next/server";
import { verifyToken, UserRole, hasRequiredRole, TokenPayload } from "@/lib/auth/jwt";

export interface AuthenticatedUser extends TokenPayload {}

export type AuthResult =
  | { user: AuthenticatedUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse };

/**
 * Server-side API Route Authorization Guard
 * Validates session token from httpOnly cookie or Authorization header,
 * and asserts that the user possesses the minimum required hierarchical role.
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
  if (!payload) {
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

  if (!hasRequiredRole(payload.role, requiredRole)) {
    return {
      errorResponse: NextResponse.json(
        {
          error: `Forbidden: Role '${payload.role}' lacks required '${requiredRole}' permission`,
          code: "FORBIDDEN",
          requiredRole,
          currentRole: payload.role,
        },
        { status: 403 }
      ),
    };
  }

  return { user: payload };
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
