import type { NextFunction, Response } from "express";
import { AppError, sendSuccess } from "../../utils/api-response.js";
import type { AuthenticatedRequest } from "../../middleware/auth.js";
import {
  createDesignSchema,
  exportProductionSchema,
  saveDesignVersionSchema,
  updateDesignSchema,
} from "./designs.schema.js";
import type { DesignService } from "./designs.service.js";

function requireActor(req: AuthenticatedRequest) {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }
  return { id: req.user.id, role: req.user.role };
}

export class DesignController {
  constructor(private readonly service: DesignService) {}

  uploadArtwork = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const asset = await this.service.uploadArtwork(actor, req.file);
      return sendSuccess(res, { asset }, 201);
    } catch (err) {
      return next(err);
    }
  };

  listDesigns = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const designs = await this.service.listDesigns(actor);
      return sendSuccess(res, { designs });
    } catch (err) {
      return next(err);
    }
  };

  getDesign = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const result = await this.service.getDesign(req.params.designId, actor);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  };

  createDesign = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const payload = createDesignSchema.parse(req.body);
      const result = await this.service.createDesign(actor, payload);
      return sendSuccess(res, result, 201);
    } catch (err) {
      return next(err);
    }
  };

  updateDesign = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const payload = updateDesignSchema.parse(req.body);
      const design = await this.service.updateDesign(req.params.designId, actor, payload);
      return sendSuccess(res, { design });
    } catch (err) {
      return next(err);
    }
  };

  deleteDesign = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const result = await this.service.deleteDesign(req.params.designId, actor);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  };

  saveVersion = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const payload = saveDesignVersionSchema.parse(req.body);
      const result = await this.service.saveVersion(req.params.designId, actor, payload);
      return sendSuccess(res, result, 201);
    } catch (err) {
      return next(err);
    }
  };

  exportProduction = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const payload = exportProductionSchema.parse(req.body);
      const result = await this.service.exportProductionFiles(req.params.designId, actor, payload);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  };
}
