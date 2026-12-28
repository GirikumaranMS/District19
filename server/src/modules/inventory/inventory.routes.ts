import { Router } from "express";
import { z } from "zod";
import { AppError, sendSuccess } from "../../utils/api-response.js";
import type { AuthenticatedRequest, createAuthMiddleware } from "../../middleware/auth.js";
import type { InventoryService } from "./inventory.service.js";

const adjustInventorySchema = z.object({
  movementType: z.enum(["PURCHASE", "ADJUSTMENT", "DAMAGED", "RETURN"]),
  quantityDelta: z.number().int().refine((n) => n !== 0, "Quantity delta cannot be 0"),
  notes: z.string().trim().min(2).max(240).default("Manual stock adjustment"),
});

const createMaterialSchema = z.object({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(120),
  category: z.enum(["BLANK_GARMENT", "PRINT_MATERIAL", "PACKAGING"]),
  unit: z.string().trim().min(1).max(20).default("pcs"),
  onHand: z.number().nonnegative().default(0),
  reorderLevel: z.number().nonnegative().default(10),
  unitCostInr: z.number().nonnegative().default(0),
});

const adjustMaterialSchema = z.object({
  movementType: z.enum(["PURCHASE", "ADJUSTMENT", "CONSUMPTION", "DAMAGED"]),
  quantityDelta: z.number().refine((n) => n !== 0, "Quantity delta cannot be 0"),
  notes: z.string().trim().min(2).max(240).default("Material update"),
});

export function buildInventoryRouters(
  service: InventoryService,
  authMiddleware: ReturnType<typeof createAuthMiddleware>
) {
  const { requireAuth, requireRole } = authMiddleware;

  const inventoryRouter = Router();
  inventoryRouter.use(requireAuth, requireRole("admin", "production_staff", "order_staff"));

  inventoryRouter.get("/", async (_req, res, next) => {
    try {
      const items = await service.listInventory();
      return sendSuccess(res, { items });
    } catch (err) {
      return next(err);
    }
  });

  inventoryRouter.get("/:inventoryId/movements", async (req, res, next) => {
    try {
      const movements = await service.listInventoryMovements(req.params.inventoryId);
      return sendSuccess(res, { movements });
    } catch (err) {
      return next(err);
    }
  });

  inventoryRouter.post(
    "/:inventoryId/adjust",
    requireRole("admin", "production_staff"),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
        const body = adjustInventorySchema.parse(req.body);
        const item = await service.adjustInventory({
          inventoryId: req.params.inventoryId,
          movementType: body.movementType,
          quantityDelta: body.quantityDelta,
          notes: body.notes,
          actorId: req.user.id,
        });
        return sendSuccess(res, { item });
      } catch (err) {
        return next(err);
      }
    }
  );

  const materialsRouter = Router();
  materialsRouter.use(requireAuth, requireRole("admin", "production_staff"));

  materialsRouter.get("/", async (_req, res, next) => {
    try {
      const materials = await service.listMaterials();
      return sendSuccess(res, { materials });
    } catch (err) {
      return next(err);
    }
  });

  materialsRouter.post("/", async (req, res, next) => {
    try {
      const body = createMaterialSchema.parse(req.body);
      const material = await service.createMaterial(body);
      return sendSuccess(res, { material }, 201);
    } catch (err) {
      return next(err);
    }
  });

  materialsRouter.post("/:materialId/adjust", async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
      const body = adjustMaterialSchema.parse(req.body);
      const material = await service.adjustMaterial({
        materialId: req.params.materialId,
        movementType: body.movementType,
        quantityDelta: body.quantityDelta,
        notes: body.notes,
        actorId: req.user.id,
      });
      return sendSuccess(res, { material });
    } catch (err) {
      return next(err);
    }
  });

  return { inventoryRouter, materialsRouter };
}
