import { Router } from "express";
import type { createAuthMiddleware } from "../../middleware/auth.js";
import { OrderController } from "./orders.controller.js";
import type { OrderService } from "./orders.service.js";

export function buildOrderRouters(
  service: OrderService,
  authMiddleware: ReturnType<typeof createAuthMiddleware>
) {
  const controller = new OrderController(service);
  const { requireAuth, requireRole, optionalAuth } = authMiddleware;

  const ordersRouter = Router();
  ordersRouter.post("/quote", optionalAuth, controller.quote);
  ordersRouter.use(requireAuth);
  ordersRouter.post("/", controller.createOrder);
  ordersRouter.get("/", controller.listOrders);
  ordersRouter.get("/:orderId", controller.getOrder);
  ordersRouter.post("/:orderId/cancel", controller.cancelOrder);
  ordersRouter.patch(
    "/:orderId/status",
    requireRole("admin", "order_staff"),
    controller.updateStatus
  );

  const couponsRouter = Router();
  couponsRouter.post("/validate", optionalAuth, controller.validateCoupon);
  couponsRouter.get("/", requireAuth, requireRole("admin", "order_staff"), controller.listCoupons);
  couponsRouter.post("/", requireAuth, requireRole("admin"), controller.createCoupon);

  return { ordersRouter, couponsRouter };
}
