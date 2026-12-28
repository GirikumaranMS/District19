import type { NextFunction, Response } from "express";
import { AppError, sendPaginated, sendSuccess } from "../../utils/api-response.js";
import type { AuthenticatedRequest } from "../../middleware/auth.js";
import {
  createCouponSchema,
  createOrderSchema,
  quoteOrderSchema,
  updateOrderStatusSchema,
  validateCouponSchema,
} from "./orders.schema.js";
import type { OrderService } from "./orders.service.js";
import type { OrderStatus } from "./orders.types.js";

function requireActor(req: AuthenticatedRequest) {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }
  return { id: req.user.id, role: req.user.role };
}

export class OrderController {
  constructor(private readonly service: OrderService) {}

  quote = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const payload = quoteOrderSchema.parse(req.body);
      const actor = req.user ? { id: req.user.id, role: req.user.role } : undefined;
      const quote = await this.service.quoteCart(payload, actor);
      return sendSuccess(res, { quote });
    } catch (err) {
      return next(err);
    }
  };

  validateCoupon = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const payload = validateCouponSchema.parse(req.body);
      const result = await this.service.validateCoupon(payload.code, payload.subtotalInr);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  };

  listCoupons = async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const coupons = await this.service.listCoupons();
      return sendSuccess(res, { coupons });
    } catch (err) {
      return next(err);
    }
  };

  createCoupon = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const payload = createCouponSchema.parse(req.body);
      const coupon = await this.service.createCoupon(payload);
      return sendSuccess(res, { coupon }, 201);
    } catch (err) {
      return next(err);
    }
  };

  createOrder = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const payload = createOrderSchema.parse(req.body);
      const order = await this.service.createOrder(actor, payload);
      return sendSuccess(res, { order }, 201);
    } catch (err) {
      return next(err);
    }
  };

  listOrders = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const scope = req.query.scope === "all" ? "all" : "mine";
      const status = typeof req.query.status === "string" ? (req.query.status as OrderStatus) : undefined;
      const page = Number(req.query.page ?? 1) || 1;
      const limit = Number(req.query.limit ?? 20) || 20;

      const result = await this.service.listOrders(actor, { scope, status, page, limit });
      return sendPaginated(res, result.orders, { page, limit, total: result.total });
    } catch (err) {
      return next(err);
    }
  };

  getOrder = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const order = await this.service.getOrder(req.params.orderId, actor);
      return sendSuccess(res, { order });
    } catch (err) {
      return next(err);
    }
  };

  cancelOrder = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const reason = typeof req.body?.reason === "string" ? req.body.reason : undefined;
      const order = await this.service.cancelOrder(req.params.orderId, actor, reason);
      return sendSuccess(res, { order });
    } catch (err) {
      return next(err);
    }
  };

  updateStatus = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const payload = updateOrderStatusSchema.parse(req.body);
      const order = await this.service.updateOrderStatus(
        req.params.orderId,
        actor,
        payload.status,
        payload.note
      );
      return sendSuccess(res, { order });
    } catch (err) {
      return next(err);
    }
  };
}
