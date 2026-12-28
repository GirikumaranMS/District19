import { Router } from "express";
import type { createAuthMiddleware } from "../../middleware/auth.js";
import { PaymentController } from "./payments.controller.js";
import type { PaymentService } from "./payments.service.js";

export function buildPaymentsRouter(
  service: PaymentService,
  authMiddleware: ReturnType<typeof createAuthMiddleware>
) {
  const controller = new PaymentController(service);
  const { requireAuth, requireRole } = authMiddleware;
  const router = Router();

  // Razorpay webhook uses raw body HMAC verification (never JWT cookie)
  router.post("/webhook", controller.webhook);

  router.post("/create-order", requireAuth, controller.createRazorpayOrder);
  router.post("/verify", requireAuth, controller.verifyPayment);
  router.post("/:orderId/refund", requireAuth, requireRole("admin", "order_staff"), controller.refundOrder);

  return router;
}
