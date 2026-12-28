import { Router } from "express";
import { authRateLimiter } from "../../middleware/security.js";
import type { createAuthMiddleware } from "../../middleware/auth.js";
import { AuthController } from "./auth.controller.js";
import type { AuthService } from "./auth.service.js";

export function buildAuthRouter(
  authService: AuthService,
  authMiddleware: ReturnType<typeof createAuthMiddleware>
) {
  const router = Router();
  const controller = new AuthController(authService);
  const { requireAuth, requireRole } = authMiddleware;

  router.post("/register", authRateLimiter, controller.register);
  router.post("/login", authRateLimiter, controller.login);
  router.post("/logout", controller.logout);
  router.post("/forgot-password", authRateLimiter, controller.forgotPassword);

  router.get("/me", requireAuth, controller.me);
  router.patch("/me", requireAuth, controller.updateMe);

  router.get("/addresses", requireAuth, controller.listAddresses);
  router.post("/addresses", requireAuth, controller.createAddress);
  router.patch("/addresses/:addressId", requireAuth, controller.updateAddress);
  router.delete("/addresses/:addressId", requireAuth, controller.deleteAddress);

  // Admin-only role assignment (customers / order_staff / production_staff cannot access)
  router.patch("/users/:userId/role", requireAuth, requireRole("admin"), controller.assignRole);

  return router;
}
