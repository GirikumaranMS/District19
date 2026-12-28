import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import type { AuthRepository } from "../src/modules/auth/auth.repository.js";
import type { ProfileRecord } from "../src/modules/auth/auth.types.js";
import { CatalogService } from "../src/modules/products/products.service.js";
import type { CatalogRepository } from "../src/modules/products/products.repository.js";
import type { CategoryRecord, ProductRecord, ProductVariantRecord } from "../src/modules/products/products.types.js";
import { AppError } from "../src/utils/api-response.js";

function makeAuthService() {
  const now = new Date().toISOString();
  const users = new Map<string, ProfileRecord>([
    [
      "cust-1",
      {
        id: "cust-1",
        email: "cust@district19.in",
        fullName: "Cust",
        phone: null,
        role: "customer",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    [
      "admin-1",
      {
        id: "admin-1",
        email: "admin@district19.in",
        fullName: "Admin",
        phone: null,
        role: "admin",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
  ]);

  const repo = {
    async verifyToken(t: string) {
      if (t === "cust") return { userId: "cust-1", email: "cust@district19.in" };
      if (t === "admin") return { userId: "admin-1", email: "admin@district19.in" };
      return null;
    },
    async findProfileById(id: string) {
      return users.get(id) ?? null;
    },
  } as unknown as AuthRepository;

  return new AuthService(repo);
}

function makeCatalogRepo(): CatalogRepository {
  const now = new Date().toISOString();
  const categories: CategoryRecord[] = [
    { id: "cat-1", name: "Oversized Tees", slug: "oversized-tees", description: null, imageUrl: null, displayOrder: 1, isActive: true },
  ];
  const products: ProductRecord[] = [
    {
      id: "prod-1",
      categoryId: "cat-1",
      category: { id: "cat-1", name: "Oversized Tees", slug: "oversized-tees" },
      name: "District19 Street Code Tee",
      slug: "street-code-tee",
      sku: "D19-STC-01",
      description: "240 GSM oversized graphic tee",
      shortDescription: "Street Code",
      productType: "READY_MADE",
      material: "100% Cotton",
      fit: "Oversized",
      gsm: 240,
      basePriceInr: 1299,
      compareAtPriceInr: 1699,
      printableRegions: [],
      customizationOptions: {},
      collectionSlugs: ["the-essentials"],
      tags: ["graphic"],
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: true,
      images: [{ id: "img-1", productId: "prod-1", url: "/assets/garments/tee-black.png", altText: "Tee", viewType: "front", isPrimary: true, sortOrder: 0 }],
      variants: [
        { id: "v-1", productId: "prod-1", sku: "D19-STC-BLK-L", colorName: "Obsidian Black", colorHex: "#111111", size: "L", gsm: 240, priceOverrideInr: null, stockAvailable: 20, isActive: true },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "prod-draft",
      categoryId: "cat-1",
      category: { id: "cat-1", name: "Oversized Tees", slug: "oversized-tees" },
      name: "Draft Secret Drop",
      slug: "draft-drop",
      sku: "D19-DRF-01",
      description: "Hidden draft",
      shortDescription: "Draft",
      productType: "CUSTOMIZABLE",
      material: "100% Cotton",
      fit: "Oversized",
      gsm: 240,
      basePriceInr: 599,
      compareAtPriceInr: null,
      printableRegions: [],
      customizationOptions: {},
      collectionSlugs: [],
      tags: [],
      isPublished: false,
      isFeatured: false,
      isNew: true,
      isBestSeller: false,
      images: [],
      variants: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    async listCategories() {
      return categories;
    },
    async createCategory(input) {
      const c = { ...input, id: `cat-${categories.length + 1}` };
      categories.push(c);
      return c;
    },
    async listProducts(query) {
      const filtered = products.filter((p) => {
        if (!query.includeUnpublished && !p.isPublished) return false;
        if (query.productType && p.productType !== query.productType) return false;
        if (query.size && !p.variants.some((v) => v.size === query.size)) return false;
        return true;
      });
      return { items: filtered, total: filtered.length };
    },
    async findProductBySlugOrId(slugOrId, includeUnpublished) {
      const p = products.find((item) => item.slug === slugOrId || item.id === slugOrId);
      if (!p || (!includeUnpublished && !p.isPublished)) return null;
      return { product: p, related: [] };
    },
    async createProduct(input: any) {
      const created: ProductRecord = {
        ...products[0],
        id: `prod-${products.length + 1}`,
        name: input.name,
        slug: input.slug,
        sku: input.sku,
        basePriceInr: input.basePriceInr,
        productType: input.productType || "READY_MADE",
        isPublished: Boolean(input.isPublished),
        variants: [],
      };
      products.push(created);
      return created;
    },
    async updateProduct(id, patch: any) {
      const p = products.find((item) => item.id === id);
      if (!p) throw new AppError(404, "PRODUCT_NOT_FOUND", "Not found");
      Object.assign(p, patch);
      return p;
    },
    async deleteProduct(id) {
      const idx = products.findIndex((p) => p.id === id);
      if (idx < 0) throw new AppError(404, "PRODUCT_NOT_FOUND", "Not found");
      products.splice(idx, 1);
    },
    async createVariant(productId, input) {
      const v: ProductVariantRecord = {
        id: `var-${Date.now()}`,
        productId,
        sku: input.sku,
        colorName: input.colorName,
        colorHex: input.colorHex,
        size: input.size,
        gsm: input.gsm,
        priceOverrideInr: input.priceOverrideInr ?? null,
        stockAvailable: input.initialStock,
        isActive: input.isActive,
      };
      products.find((p) => p.id === productId)?.variants.push(v);
      return v;
    },
    async updateVariant(variantId, patch: any) {
      for (const p of products) {
        const v = p.variants.find((item) => item.id === variantId);
        if (v) {
          Object.assign(v, patch);
          return v;
        }
      }
      throw new AppError(404, "VARIANT_NOT_FOUND", "Not found");
    },
  };
}

describe("Phase 5: Catalog, Variants & RBAC", () => {
  const app = createApp({
    authService: makeAuthService(),
    catalogService: new CatalogService(makeCatalogRepo()),
  });

  it("hides unpublished drafts from public visitors while allowing admin when includeUnpublished=true", async () => {
    const pub = await request(app).get("/api/v1/products?includeUnpublished=true");
    expect(pub.status).toBe(200);
    expect(pub.body.data).toHaveLength(1);
    expect(pub.body.data[0].slug).toBe("street-code-tee");

    const adm = await request(app)
      .get("/api/v1/products?includeUnpublished=true")
      .set("Authorization", "Bearer admin");
    expect(adm.status).toBe(200);
    expect(adm.body.data).toHaveLength(2);
  });

  it("returns 404 for unpublished product detail to public and 200 for published slug", async () => {
    const draft = await request(app).get("/api/v1/products/draft-drop");
    expect(draft.status).toBe(404);

    const live = await request(app).get("/api/v1/products/street-code-tee");
    expect(live.status).toBe(200);
    expect(live.body.data.product.variants[0].stockAvailable).toBe(20);
  });

  it("rejects non-admin product creation (403) and permits admin creation (201)", async () => {
    const payload = {
      name: "New Studio Blank",
      slug: "new-studio-blank",
      sku: "D19-BL-NEW",
      basePriceInr: 699,
      productType: "CUSTOMIZABLE",
      isPublished: true,
    };

    const cust = await request(app)
      .post("/api/v1/products")
      .set("Authorization", "Bearer cust")
      .send(payload);
    expect(cust.status).toBe(403);

    const adm = await request(app)
      .post("/api/v1/products")
      .set("Authorization", "Bearer admin")
      .send(payload);
    expect(adm.status).toBe(201);
    expect(adm.body.data.product.slug).toBe("new-studio-blank");
  });
});
