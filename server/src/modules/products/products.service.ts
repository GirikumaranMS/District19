import { AppError } from "../../utils/api-response.js";
import type { CatalogRepository } from "./products.repository.js";
import type { CategoryRecord, ProductListQuery } from "./products.types.js";

export class CatalogService {
  constructor(private readonly repo: CatalogRepository) {}

  listCategories(includeInactive = false) {
    return this.repo.listCategories(includeInactive);
  }

  createCategory(input: Omit<CategoryRecord, "id">) {
    return this.repo.createCategory(input);
  }

  listProducts(query: ProductListQuery) {
    return this.repo.listProducts(query);
  }

  async getProductDetail(slugOrId: string, includeUnpublished = false) {
    const found = await this.repo.findProductBySlugOrId(slugOrId, includeUnpublished);
    if (!found) {
      throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }
    return found;
  }

  createProduct(input: Record<string, unknown>, actorId: string) {
    return this.repo.createProduct(input, actorId);
  }

  updateProduct(id: string, patch: Record<string, unknown>, actorId: string) {
    return this.repo.updateProduct(id, patch, actorId);
  }

  deleteProduct(id: string, actorId: string) {
    return this.repo.deleteProduct(id, actorId);
  }

  createVariant(
    productId: string,
    input: {
      sku: string;
      colorName: string;
      colorHex: string;
      size: "XXS" | "XS" | "S" | "M" | "L" | "XL" | "XXL" | "3XL" | "4XL" | "5XL";
      gsm: number;
      priceOverrideInr?: number | null;
      initialStock: number;
      isActive: boolean;
    }
  ) {
    return this.repo.createVariant(productId, input);
  }

  updateVariant(variantId: string, patch: Record<string, unknown>) {
    return this.repo.updateVariant(variantId, patch);
  }
}
