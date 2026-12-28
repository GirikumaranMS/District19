import { Router } from "express";
import multer from "multer";
import type { createAuthMiddleware } from "../../middleware/auth.js";
import { DesignController } from "./designs.controller.js";
import type { DesignService } from "./designs.service.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});

export function buildDesignsRouter(
  service: DesignService,
  authMiddleware: ReturnType<typeof createAuthMiddleware>
) {
  const controller = new DesignController(service);
  const { requireAuth } = authMiddleware;
  const router = Router();

  router.use(requireAuth);

  router.post("/upload", upload.single("file"), controller.uploadArtwork);
  router.get("/", controller.listDesigns);
  router.post("/", controller.createDesign);
  router.get("/:designId", controller.getDesign);
  router.patch("/:designId", controller.updateDesign);
  router.delete("/:designId", controller.deleteDesign);
  router.post("/:designId/versions", controller.saveVersion);
  router.post("/:designId/export", controller.exportProduction);

  return router;
}
