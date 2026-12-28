import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/api-response.js";
import type { AuthService } from "../modules/auth/auth.service.js";
import type { AuthenticatedUser, UserRole } from "../modules/auth/auth.types.js";

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function createAuthMiddleware(authService: AuthService) {
  const requireAuth = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        throw new AppError(401, "UNAUTHORIZED", "Missing Bearer authentication token.");
      }
      req.user = await authService.authenticateToken(token);
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireRole = (...allowedRoles: UserRole[]) => {
    return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
      if (!req.user) {
        next(new AppError(401, "UNAUTHORIZED", "Authentication required."));
        return;
      }
      if (!allowedRoles.includes(req.user.role)) {
        next(
          new AppError(
            403,
            "FORBIDDEN",
            "You do not have permission to perform this action."
          )
        );
        return;
      }
      next();
    };
  };

  const optionalAuth = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);
    if (token) {
      try {
        req.user = await authService.authenticateToken(token);
      } catch {
        req.user = undefined;
      }
    }
    next();
  };

  return { requireAuth, requireRole, optionalAuth };
}
