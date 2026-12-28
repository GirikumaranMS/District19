import { Router } from "express";
import { z } from "zod";
import { AppError, sendSuccess } from "../../utils/api-response.js";
import type { AuthenticatedRequest, createAuthMiddleware } from "../../middleware/auth.js";
import type { ProductionJobStatus, ProductionService } from "./production.service.js";

const transitionSchema = z.object({
  toStatus: z.enum([
    "PENDING",
    "DESIGN_REVIEW",
    "STOCK_RESERVED",
    "ALLOCATED",
    "PRINTING",
    "QUALITY_CHECK",
    "REPRINT_REQUIRED",
    "APPROVED",
    "PACKING",
    "DISPATCHED",
    "DELIVERED",
    "CANCELLED",
  ]),
  qualityStatus: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  notes: z.string().trim().max(400).optional(),
  assignedTo: z.string().uuid().nullable().optional(),
});

const materialUsageSchema = z.object({
  materialId: z.string().uuid(),
  quantityUsed: z.number().positive(),
  notes: z.string().trim().max(240).optional(),
});

export function buildProductionRouter(
  service: ProductionService,
  authMiddleware: ReturnType<typeof createAuthMiddleware>
) {
  const { requireAuth, requireRole } = authMiddleware;
  const router = Router();

  router.use(requireAuth, requireRole("admin", "production_staff", "order_staff"));

  router.get("/jobs", async (req, res, next) => {
    try {
      const status =
        typeof req.query.status === "string" ? (req.query.status as ProductionJobStatus) : undefined;
      const jobs = await service.listJobs(status);
      return sendSuccess(res, { jobs });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/jobs/:jobId", async (req, res, next) => {
    try {
      const detail = await service.getJob(req.params.jobId);
      return sendSuccess(res, detail);
    } catch (err) {
      return next(err);
    }
  });

  router.patch(
    "/jobs/:jobId/transition",
    requireRole("admin", "production_staff"),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
        const body = transitionSchema.parse(req.body);
        const job = await service.transitionJob({
          jobId: req.params.jobId,
          toStatus: body.toStatus,
          qualityStatus: body.qualityStatus,
          notes: body.notes,
          assignedTo: body.assignedTo,
          actorId: req.user.id,
        });
        return sendSuccess(res, { job });
      } catch (err) {
        return next(err);
      }
    }
  );

  router.post(
    "/jobs/:jobId/materials",
    requireRole("admin", "production_staff"),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
        const body = materialUsageSchema.parse(req.body);
        const usage = await service.recordMaterialUsage({
          jobId: req.params.jobId,
          materialId: body.materialId,
          quantityUsed: body.quantityUsed,
          notes: body.notes,
          actorId: req.user.id,
        });
        return sendSuccess(res, { usage }, 201);
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}
