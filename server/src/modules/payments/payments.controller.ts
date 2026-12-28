import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { AppError, sendSuccess } from "../../utils/api-response.js";
import type { AuthenticatedRequest } from "../../middleware/auth.js";
import type { PaymentService } from "./payments.service.js";

const createOrderSchema = z.object({
  orderId: z.string().uuid(),
});

const verifySchema = z.object({
  orderId: z.string().uuid(),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

const refundSchema = z.object({
  amountInr: z.number().positive().optional(),
  reason: z.string().trim().min(3).max(300).default("Customer refund requested"),
});

export class PaymentController {
  constructor(private readonly service: PaymentService) {}

  createRazorpayOrder = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
      const { orderId } = createOrderSchema.parse(req.body);
      const data = await this.service.createRazorpayOrder(orderId, {
        id: req.user.id,
        role: req.user.role,
      });
      return sendSuccess(res, data, 201);
    } catch (err) {
      return next(err);
    }
  };

  verifyPayment = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
      const payload = verifySchema.parse(req.body);
      const result = await this.service.verifyPayment(
        { id: req.user.id, role: req.user.role },
        payload
      );
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  };

  webhook = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
      const signature = req.header("x-razorpay-signature");
      const eventId = req.header("x-razorpay-event-id");
      const result = await this.service.handleWebhook({
        rawBody,
        signature,
        eventIdHeader: eventId,
        body: (req.body ?? {}) as Record<string, unknown>,
      });
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  };

  refundOrder = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
      const payload = refundSchema.parse(req.body ?? {});
      const refund = await this.service.refundOrder(
        req.params.orderId,
        { id: req.user.id, role: req.user.role },
        payload
      );
      return sendSuccess(res, { payment: refund });
    } catch (err) {
      return next(err);
    }
  };
}
