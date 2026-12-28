import { Router } from "express";
import type { createAuthMiddleware } from "../../middleware/auth.js";
import { CatalogController } from "./products.controller.js";
import type { CatalogService } from "./products.service.js";

export function buildCatalogRouters(
  catalogService: CatalogService,
  authMiddleware: ReturnType<typeof createAuthMiddleware>
) {
  const controller = new CatalogController(catalogService);
  const { requireAuth, requireRole, optionalAuth } = authMiddleware;

  const categoriesRouter = Router();
  categoriesRouter.get("/", optionalAuth, controller.listCategories);
  categoriesRouter.post("/", requireAuth, requireRole("admin"), controller.createCategory);

  const productsRouter = Router();
  productsRouter.get("/", optionalAuth, controller.listProducts);
  productsRouter.get("/:slugOrId", optionalAuth, controller.getProduct);
  productsRouter.post("/", requireAuth, requireRole("admin"), controller.createProduct);
  productsRouter.patch("/:id", requireAuth, requireRole("admin"), controller.updateProduct);
  productsRouter.patch("/:id/publish", requireAuth, requireRole("admin"), controller.togglePublish);
  productsRouter.delete("/:id", requireAuth, requireRole("admin"), controller.deleteProduct);
  productsRouter.post("/:id/variants", requireAuth, requireRole("admin"), controller.createVariant);

  const variantsRouter = Router();
  variantsRouter.patch("/:variantId", requireAuth, requireRole("admin"), controller.updateVariant);

  return { categoriesRouter, productsRouter, variantsRouter };
}
