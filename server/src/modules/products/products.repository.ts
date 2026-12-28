import { getSupabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../utils/api-response.js";
import type {
  CategoryRecord,
  ProductListQuery,
  ProductRecord,
  ProductVariantRecord,
} from "./products.types.js";

export interface CatalogRepository {
  listCategories(includeInactive?: boolean): Promise<CategoryRecord[]>;
  createCategory(input: Omit<CategoryRecord, "id">): Promise<CategoryRecord>;
  listProducts(query: ProductListQuery): Promise<{ items: ProductRecord[]; total: number }>;
  findProductBySlugOrId(
    slugOrId: string,
    includeUnpublished: boolean
  ): Promise<{ product: ProductRecord; related: ProductRecord[] } | null>;
  createProduct(input: Record<string, unknown>, actorId: string): Promise<ProductRecord>;
  updateProduct(id: string, patch: Record<string, unknown>, actorId: string): Promise<ProductRecord>;
  deleteProduct(id: string, actorId: string): Promise<void>;
  createVariant(
    productId: string,
    input: {
      sku: string;
      colorName: string;
      colorHex: string;
      size: ProductVariantRecord["size"];
      gsm: number;
      priceOverrideInr?: number | null;
      initialStock: number;
      isActive: boolean;
    }
  ): Promise<ProductVariantRecord>;
  updateVariant(variantId: string, patch: Record<string, unknown>): Promise<ProductVariantRecord>;
}

function mapCategory(row: any): CategoryRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? null,
    imageUrl: row.image_url ?? null,
    displayOrder: Number(row.display_order || 0),
    isActive: Boolean(row.is_active),
  };
}

function mapVariant(row: any): ProductVariantRecord {
  const inv = Array.isArray(row.inventory) ? row.inventory[0] : row.inventory;
  const available = inv ? Math.max(0, Number(inv.on_hand || 0) - Number(inv.reserved || 0)) : 0;
  return {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    colorName: row.color_name,
    colorHex: row.color_hex,
    size: row.size,
    gsm: Number(row.gsm || 240),
    priceOverrideInr: row.price_override_inr != null ? Number(row.price_override_inr) : null,
    stockAvailable: available,
    isActive: Boolean(row.is_active),
  };
}

function mapProduct(row: any): ProductRecord {
  const images = (row.product_images || [])
    .slice()
    .sort((a: any, b: any) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
    .map((img: any) => ({
      id: img.id,
      productId: img.product_id,
      url: img.url,
      altText: img.alt_text || "",
      viewType: img.view_type || "front",
      isPrimary: Boolean(img.is_primary),
      sortOrder: Number(img.sort_order || 0),
    }));

  const variants = (row.product_variants || []).map(mapVariant);

  return {
    id: row.id,
    categoryId: row.category_id ?? null,
    category: row.categories
      ? { id: row.categories.id, name: row.categories.name, slug: row.categories.slug }
      : null,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    description: row.description || "",
    shortDescription: row.short_description || "",
    productType: row.product_type,
    material: row.material || "",
    fit: row.fit || "",
    gsm: Number(row.gsm || 240),
    basePriceInr: Number(row.base_price_inr),
    compareAtPriceInr: row.compare_at_price_inr != null ? Number(row.compare_at_price_inr) : null,
    printableRegions: Array.isArray(row.printable_regions) ? row.printable_regions : [],
    customizationOptions: row.customization_options || {},
    collectionSlugs: Array.isArray(row.collection_slugs) ? row.collection_slugs : [],
    tags: Array.isArray(row.tags) ? row.tags : [],
    isPublished: Boolean(row.is_published),
    isFeatured: Boolean(row.is_featured),
    isNew: Boolean(row.is_new),
    isBestSeller: Boolean(row.is_best_seller),
    images,
    variants,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseCatalogRepository implements CatalogRepository {
  private requireClient() {
    const sb = getSupabaseAdmin();
    if (!sb) {
      throw new AppError(
        503,
        "SUPABASE_NOT_CONFIGURED",
        "Supabase credentials are not configured."
      );
    }
    return sb;
  }

  async listCategories(includeInactive = false): Promise<CategoryRecord[]> {
    const sb = this.requireClient();
    let q = sb.from("categories").select("*").order("display_order", { ascending: true });
    if (!includeInactive) {
      q = q.eq("is_active", true);
    }
    const { data, error } = await q;
    if (error) throw new AppError(500, "CATEGORY_QUERY_FAILED", error.message);
    return (data || []).map(mapCategory);
  }

  async createCategory(input: Omit<CategoryRecord, "id">): Promise<CategoryRecord> {
    const sb = this.requireClient();
    const { data, error } = await sb
      .from("categories")
      .insert({
        name: input.name,
        slug: input.slug,
        description: input.description,
        image_url: input.imageUrl,
        display_order: input.displayOrder,
        is_active: input.isActive,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(400, "CATEGORY_CREATE_FAILED", error?.message || "Failed to create category.");
    }
    return mapCategory(data);
  }

  async listProducts(query: ProductListQuery): Promise<{ items: ProductRecord[]; total: number }> {
    const sb = this.requireClient();
    let req = sb
      .from("products")
      .select(
        "*, categories(id,name,slug), product_images(*), product_variants(*, inventory(on_hand,reserved))",
        { count: "exact" }
      );

    if (!query.includeUnpublished) req = req.eq("is_published", true);
    if (query.productType) req = req.eq("product_type", query.productType);
    if (query.featured !== undefined) req = req.eq("is_featured", query.featured);
    if (query.isNew !== undefined) req = req.eq("is_new", query.isNew);
    if (query.bestSeller !== undefined) req = req.eq("is_best_seller", query.bestSeller);
    if (query.minPrice !== undefined) req = req.gte("base_price_inr", query.minPrice);
    if (query.maxPrice !== undefined) req = req.lte("base_price_inr", query.maxPrice);
    if (query.collection) req = req.contains("collection_slugs", [query.collection]);
    if (query.search) {
      req = req.or(`name.ilike.%${query.search}%,description.ilike.%${query.search}%,sku.ilike.%${query.search}%`);
    }
    if (query.category) {
      const { data: cat } = await sb
        .from("categories")
        .select("id")
        .eq("slug", query.category)
        .maybeSingle();
      if (!cat) return { items: [], total: 0 };
      req = req.eq("category_id", cat.id);
    }

    if (query.sort === "price_asc") req = req.order("base_price_inr", { ascending: true });
    else if (query.sort === "price_desc") req = req.order("base_price_inr", { ascending: false });
    else if (query.sort === "newest") req = req.order("created_at", { ascending: false });
    else if (query.sort === "bestseller") {
      req = req.order("is_best_seller", { ascending: false }).order("created_at", { ascending: false });
    } else {
      req = req.order("is_featured", { ascending: false }).order("created_at", { ascending: false });
    }

    const from = (query.page - 1) * query.limit;
    const to = from + query.limit - 1;
    const { data, error, count } = await req.range(from, to);
    if (error) throw new AppError(500, "PRODUCT_QUERY_FAILED", error.message);

    let items = (data || []).map(mapProduct);
    if (query.size || query.color) {
      items = items.filter((p) =>
        p.variants.some(
          (v) =>
            v.isActive &&
            (!query.size || v.size === query.size) &&
            (!query.color || v.colorName.toLowerCase().includes(query.color.toLowerCase()))
        )
      );
    }

    return { items, total: count ?? items.length };
  }

  async findProductBySlugOrId(slugOrId: string, includeUnpublished: boolean) {
    const sb = this.requireClient();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slugOrId
    );

    let q = sb
      .from("products")
      .select("*, categories(id,name,slug), product_images(*), product_variants(*, inventory(on_hand,reserved))");
    q = isUuid ? q.eq("id", slugOrId) : q.eq("slug", slugOrId);
    if (!includeUnpublished) q = q.eq("is_published", true);

    const { data, error } = await q.maybeSingle();
    if (error) throw new AppError(500, "PRODUCT_LOOKUP_FAILED", error.message);
    if (!data) return null;

    const product = mapProduct(data);

    let relQuery = sb
      .from("products")
      .select("*, categories(id,name,slug), product_images(*), product_variants(*, inventory(on_hand,reserved))")
      .eq("is_published", true)
      .neq("id", product.id)
      .limit(4);
    if (product.categoryId) {
      relQuery = relQuery.eq("category_id", product.categoryId);
    }
    const { data: relRows } = await relQuery;

    return {
      product,
      related: (relRows || []).map(mapProduct),
    };
  }

  async createProduct(input: Record<string, any>, actorId: string): Promise<ProductRecord> {
    const sb = this.requireClient();
    const { data: created, error } = await sb
      .from("products")
      .insert({
        category_id: input.categoryId ?? null,
        name: input.name,
        slug: input.slug,
        sku: input.sku,
        description: input.description ?? "",
        short_description: input.shortDescription ?? "",
        product_type: input.productType ?? "READY_MADE",
        material: input.material ?? "100% Combed Cotton",
        fit: input.fit ?? "Oversized Boxy Drop-Shoulder",
        gsm: input.gsm ?? 240,
        base_price_inr: input.basePriceInr,
        compare_at_price_inr: input.compareAtPriceInr ?? null,
        printable_regions: input.printableRegions ?? [],
        customization_options: input.customizationOptions ?? {},
        collection_slugs: input.collectionSlugs ?? [],
        tags: input.tags ?? [],
        is_published: Boolean(input.isPublished),
        is_featured: Boolean(input.isFeatured),
        is_new: input.isNew !== undefined ? Boolean(input.isNew) : true,
        is_best_seller: Boolean(input.isBestSeller),
      })
      .select("*")
      .single();

    if (error || !created) {
      throw new AppError(400, "PRODUCT_CREATE_FAILED", error?.message || "Could not create product.");
    }

    if (Array.isArray(input.images) && input.images.length > 0) {
      await sb.from("product_images").insert(
        input.images.map((img: any, idx: number) => ({
          product_id: created.id,
          url: img.url,
          alt_text: img.altText || input.name,
          view_type: img.viewType || "front",
          is_primary: idx === 0 || Boolean(img.isPrimary),
          sort_order: img.sortOrder ?? idx,
        }))
      );
    }

    await sb.from("audit_logs").insert({
      actor_id: actorId,
      actor_role: "admin",
      action: "PRODUCT_CREATE",
      entity_type: "product",
      entity_id: created.id,
      after_state: { sku: created.sku, name: created.name },
    });

    const loaded = await this.findProductBySlugOrId(created.id, true);
    return loaded!.product;
  }

  async updateProduct(id: string, patch: Record<string, any>, actorId: string): Promise<ProductRecord> {
    const sb = this.requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.categoryId !== undefined) mapped.category_id = patch.categoryId;
    if (patch.name !== undefined) mapped.name = patch.name;
    if (patch.slug !== undefined) mapped.slug = patch.slug;
    if (patch.sku !== undefined) mapped.sku = patch.sku;
    if (patch.description !== undefined) mapped.description = patch.description;
    if (patch.shortDescription !== undefined) mapped.short_description = patch.shortDescription;
    if (patch.productType !== undefined) mapped.product_type = patch.productType;
    if (patch.material !== undefined) mapped.material = patch.material;
    if (patch.fit !== undefined) mapped.fit = patch.fit;
    if (patch.gsm !== undefined) mapped.gsm = patch.gsm;
    if (patch.basePriceInr !== undefined) mapped.base_price_inr = patch.basePriceInr;
    if (patch.compareAtPriceInr !== undefined) mapped.compare_at_price_inr = patch.compareAtPriceInr;
    if (patch.printableRegions !== undefined) mapped.printable_regions = patch.printableRegions;
    if (patch.customizationOptions !== undefined) mapped.customization_options = patch.customizationOptions;
    if (patch.collectionSlugs !== undefined) mapped.collection_slugs = patch.collectionSlugs;
    if (patch.tags !== undefined) mapped.tags = patch.tags;
    if (patch.isPublished !== undefined) mapped.is_published = patch.isPublished;
    if (patch.isFeatured !== undefined) mapped.is_featured = patch.isFeatured;
    if (patch.isNew !== undefined) mapped.is_new = patch.isNew;
    if (patch.isBestSeller !== undefined) mapped.is_best_seller = patch.isBestSeller;

    const { data, error } = await sb
      .from("products")
      .update(mapped)
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) throw new AppError(400, "PRODUCT_UPDATE_FAILED", error.message);
    if (!data) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found.");

    await sb.from("audit_logs").insert({
      actor_id: actorId,
      actor_role: "admin",
      action: "PRODUCT_UPDATE",
      entity_type: "product",
      entity_id: id,
      after_state: mapped,
    });

    const loaded = await this.findProductBySlugOrId(id, true);
    return loaded!.product;
  }

  async deleteProduct(id: string, actorId: string): Promise<void> {
    const sb = this.requireClient();
    const { data, error } = await sb
      .from("products")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AppError(400, "PRODUCT_DELETE_FAILED", error.message);
    if (!data) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found.");

    await sb.from("audit_logs").insert({
      actor_id: actorId,
      actor_role: "admin",
      action: "PRODUCT_DELETE",
      entity_type: "product",
      entity_id: id,
    });
  }

  async createVariant(productId: string, input: any): Promise<ProductVariantRecord> {
    const sb = this.requireClient();
    const { data: vRow, error } = await sb
      .from("product_variants")
      .insert({
        product_id: productId,
        sku: input.sku,
        color_name: input.colorName,
        color_hex: input.colorHex,
        size: input.size,
        gsm: input.gsm,
        price_override_inr: input.priceOverrideInr ?? null,
        is_active: input.isActive,
      })
      .select("*")
      .single();

    if (error || !vRow) {
      throw new AppError(400, "VARIANT_CREATE_FAILED", error?.message || "Could not create variant.");
    }

    await sb.from("inventory").insert({
      variant_id: vRow.id,
      sku: vRow.sku,
      opening_stock: input.initialStock,
      on_hand: input.initialStock,
      reserved: 0,
    });

    return mapVariant({ ...vRow, inventory: { on_hand: input.initialStock, reserved: 0 } });
  }

  async updateVariant(variantId: string, patch: Record<string, any>): Promise<ProductVariantRecord> {
    const sb = this.requireClient();
    const mapped: Record<string, unknown> = {};
    if (patch.sku !== undefined) mapped.sku = patch.sku;
    if (patch.colorName !== undefined) mapped.color_name = patch.colorName;
    if (patch.colorHex !== undefined) mapped.color_hex = patch.colorHex;
    if (patch.size !== undefined) mapped.size = patch.size;
    if (patch.gsm !== undefined) mapped.gsm = patch.gsm;
    if (patch.priceOverrideInr !== undefined) mapped.price_override_inr = patch.priceOverrideInr;
    if (patch.isActive !== undefined) mapped.is_active = patch.isActive;

    const { data, error } = await sb
      .from("product_variants")
      .update(mapped)
      .eq("id", variantId)
      .select("*, inventory(on_hand,reserved)")
      .maybeSingle();

    if (error) throw new AppError(400, "VARIANT_UPDATE_FAILED", error.message);
    if (!data) throw new AppError(404, "VARIANT_NOT_FOUND", "Variant not found.");
    return mapVariant(data);
  }
}
