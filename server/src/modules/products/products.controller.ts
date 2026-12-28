import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest } from "../../middleware/auth.js";
import { sendPaginated, sendSuccess } from "../../utils/api-response.js";
import {
  createCategorySchema,
  createProductSchema,
  createVariantSchema,
  listProductsQuerySchema,
  publishToggleSchema,
  updateProductSchema,
  updateVariantSchema,
} from "./products.schema.js";
import type { CatalogService } from "./products.service.js";

export class CatalogController {
  constructor(private readonly service: CatalogService) {}

  listCategories = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const includeInactive = req.user?.role === "admin" && req.query.all === "true";
      const categories = await this.service.listCategories(includeInactive);
      return sendSuccess(res, { categories });
    } catch (err) {
      next(err);
    }
  };

  createCategory = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = createCategorySchema.parse(req.body);
      const category = await this.service.createCategory({
        name: body.name,
        slug: body.slug,
        description: body.description ?? null,
        imageUrl: body.imageUrl ?? null,
        displayOrder: body.displayOrder,
        isActive: body.isActive,
      });
      return sendSuccess(res, { category }, 201);
    } catch (err) {
      next(err);
    }
  };

  listProducts = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = listProductsQuerySchema.parse(req.query);
      const isPrivileged =
        req.user?.role === "admin" ||
        req.user?.role === "order_staff" ||
        req.user?.role === "production_staff";

      const { items, total } = await this.service.listProducts({
        ...parsed,
        includeUnpublished: isPrivileged ? parsed.includeUnpublished : false,
      });

      return sendPaginated(res, items, {
        page: parsed.page,
        limit: parsed.limit,
        total,
      });
    } catch (err) {
      next(err);
    }
  };

  getProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const isPrivileged =
        req.user?.role === "admin" ||
        req.user?.role === "order_staff" ||
        req.user?.role === "production_staff";

      const detail = await this.service.getProductDetail(req.params.slugOrId, isPrivileged);
      return sendSuccess(res, detail);
    } catch (err) {
      next(err);
    }
  };

  createProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = createProductSchema.parse(req.body);
      const product = await this.service.createProduct(body, req.user!.id);
      return sendSuccess(res, { product }, 201);
    } catch (err) {
      next(err);
    }
  };

  updateProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = updateProductSchema.parse(req.body);
      const product = await this.service.updateProduct(req.params.id, body, req.user!.id);
      return sendSuccess(res, { product });
    } catch (err) {
      next(err);
    }
  };

  togglePublish = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = publishToggleSchema.parse(req.body);
      const product = await this.service.updateProduct(
        req.params.id,
        { isPublished: body.isPublished },
        req.user!.id
      );
      return sendSuccess(res, { product });
    } catch (err) {
      next(err);
    }
  };

  deleteProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await this.service.deleteProduct(req.params.id, req.user!.id);
      return sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  };

  createVariant = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = createVariantSchema.parse(req.body);
      const variant = await this.service.createVariant(req.params.id, body);
      return sendSuccess(res, { variant }, 201);
    } catch (err) {
      next(err);
    }
  };

  updateVariant = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const body = updateVariantSchema.parse(req.body);
      const variant = await this.service.updateVariant(req.params.variantId, body);
      return sendSuccess(res, { variant });
    } catch (err) {
      next(err);
    }
  };
}
