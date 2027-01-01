import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { slugify } from "@/lib/utils";
import { requireManagerAccess } from "@/lib/auth/admin-auth";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";
import { PRODUCT_SIZES, compareProductSizes } from "@/config/sizes";
import { invalidateProductCache } from "@/lib/cache/redis";
import { enqueueNewArrivalCampaign } from "@/lib/email/queue";

const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(160),
  sku: z.string().trim().max(80).optional(),
  description: z.string().trim().max(4000).optional(),
  shortDescription: z.string().trim().max(400).optional(),
  material: z.string().trim().max(200).optional(),
  fit: z.string().trim().max(200).optional(),
  careInstructions: z.string().trim().max(1000).optional(),
  price: z.coerce.number().finite().positive("Price must be positive"),
  compareAtPrice: z.coerce.number().finite().positive().optional().nullable(),
  costPrice: z.coerce.number().finite().nonnegative().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  collectionId: z.string().optional().nullable(),
  tags: z.string().max(400).optional(),
  isFeatured: z.boolean().optional().default(false),
  isNew: z.boolean().optional().default(true),
  isBestSeller: z.boolean().optional().default(false),
  isLimitedDrop: z.boolean().optional().default(false),
  initialStock: z.coerce.number().int().min(0).max(100000).optional().default(50),
  images: z.array(z.object({ url: z.string().min(1), viewType: z.string().optional() })).optional().default([]),
  colors: z.array(z.string().min(1)).min(1).optional().default(["Obsidian Black"]),
  sizes: z.array(z.enum(PRODUCT_SIZES)).min(1).optional().default(["S", "M", "L", "XL"]),
});

export async function GET(req: Request) {
  try {
    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const rawProducts = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        category: true,
        collection: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ colorName: "asc" }, { size: "asc" }] },
        _count: { select: { reviews: true } },
      },
    });
    const products = rawProducts.map((p) => ({
      ...p,
      variants: [...p.variants].sort(
        (a, b) => a.colorName.localeCompare(b.colorName) || compareProductSizes(a.size, b.size)
      ),
    }));

    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const parsed = createProductSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid product payload" },
        { status: 400 }
      );
    }

    const {
      name,
      sku,
      description,
      shortDescription,
      material,
      fit,
      careInstructions,
      price: parsedPrice,
      compareAtPrice,
      costPrice,
      categoryId,
      collectionId,
      tags,
      isFeatured,
      isNew,
      isBestSeller,
      isLimitedDrop,
      initialStock,
      images,
      colors,
      sizes,
    } = parsed.data;

    const generatedSlug = slugify(name) + "-" + Math.floor(100 + Math.random() * 900);
    const generatedSku = sku || `D19-${name.substring(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          name,
          slug: generatedSlug,
          sku: generatedSku,
          description: description || "Heavyweight streetwear essential tee.",
          shortDescription: shortDescription || "Streetwear essential.",
          material: material || "100% Combed Cotton (240 GSM)",
          fit: fit || "Oversized / Relaxed Fit",
          careInstructions: careInstructions || "Machine wash cold inside out.",
          price: parsedPrice,
          compareAtPrice: compareAtPrice ?? null,
          costPrice: costPrice ?? null,
          categoryId: categoryId || null,
          collectionId: collectionId || null,
          tags: tags || "",
          isFeatured,
          isNew,
          isBestSeller,
          isLimitedDrop,
        },
      });

      if (Number.isFinite(parsedPrice) && parsedPrice > 0) {
        await tx.priceHistory.create({
          data: {
            productId: created.id,
            price: parsedPrice,
          },
        });
      }

      // Images
      const defaultImages = images.length > 0 ? images : [
        { url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=1000&auto=format&fit=crop&q=80", viewType: "back", isPrimary: false },
      ];

      for (let i = 0; i < defaultImages.length; i++) {
        await tx.productImage.create({
          data: {
            productId: created.id,
            url: defaultImages[i].url,
            alt: name,
            viewType: defaultImages[i].viewType || "front",
            sortOrder: i,
            isPrimary: i === 0,
          },
        });
      }

      // Generate variant combinations
      for (const color of colors) {
        for (const size of sizes) {
          const varSku = `${generatedSku}-${color.substring(0, 3).toUpperCase()}-${size}`;
          await tx.productVariant.create({
            data: {
              productId: created.id,
              sku: varSku,
              colorName: color,
              colorHex: color.toLowerCase().includes("white") ? "#F7F7F5" : "#0A0A0A",
              size,
              price: parsedPrice,
              compareAtPrice: compareAtPrice ?? null,
              stock: initialStock,
              isActive: true,
            },
          });
        }
      }

      return created;
    });

    // Record in AuditLog
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "Product",
      entityId: product.id,
      afterState: { name: product.name, price: product.price, sku: product.sku },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    await invalidateProductCache({ productId: product.id, slug: product.slug });
    if (product.isNew && product.isPublished) {
      const heroImage =
        images[0]?.url ||
        "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop&q=80";
      void enqueueNewArrivalCampaign({
        productId: product.id,
        productName: product.name,
        slug: product.slug,
        price: product.price,
        imageUrl: heroImage,
      }).catch(() => {});
    }
    try {
      revalidatePath("/");
      revalidatePath("/shop");
      revalidatePath(`/product/${product.slug}`);
    } catch {}

    return NextResponse.json({ success: true, product });
  } catch (error: any) {
    console.error("Create product failed:", error);
    return NextResponse.json({ message: error.message || "Failed to create product" }, { status: 500 });
  }
}
