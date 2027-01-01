import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/db/prisma";
import { requireManagerAccess } from "@/lib/auth/admin-auth";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";
import { isProductSize, compareProductSizes } from "@/config/sizes";
import { invalidateProductCache } from "@/lib/cache/redis";
import { enqueueNewArrivalCampaign } from "@/lib/email/queue";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        collection: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ colorName: "asc" }, { size: "asc" }] },
        reviews: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });

    if (!product) {
      return NextResponse.json({ message: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, product });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || "Failed to fetch product" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = params;
    const body = await req.json();
    if (
      Array.isArray(body.variants) &&
      body.variants.some((variant: { size?: unknown }) => typeof variant.size !== "string" || !isProductSize(variant.size.trim()))
    ) {
      return NextResponse.json({ message: "Choose a supported product size." }, { status: 400 });
    }

    const existingProduct = await prisma.product.findUnique({ where: { id } });
    if (!existingProduct) {
      return NextResponse.json({ message: "Product not found" }, { status: 404 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updateData: any = {};
      if (body.name !== undefined) updateData.name = body.name;
      if (body.sku !== undefined) updateData.sku = body.sku;
      if (body.description !== undefined) updateData.description = body.description;
      if (body.shortDescription !== undefined) updateData.shortDescription = body.shortDescription;
      if (body.material !== undefined) updateData.material = body.material;
      if (body.fit !== undefined) updateData.fit = body.fit;
      if (body.careInstructions !== undefined) updateData.careInstructions = body.careInstructions;
      if (body.tags !== undefined) updateData.tags = body.tags;
      if (body.price !== undefined) updateData.price = parseFloat(body.price);
      if (body.compareAtPrice !== undefined) {
        updateData.compareAtPrice = body.compareAtPrice ? parseFloat(body.compareAtPrice) : null;
      }
      if (body.costPrice !== undefined) {
        updateData.costPrice = body.costPrice ? parseFloat(body.costPrice) : null;
      }
      if (body.categoryId !== undefined) updateData.categoryId = body.categoryId || null;
      if (body.collectionId !== undefined) updateData.collectionId = body.collectionId || null;
      if (body.isPublished !== undefined) updateData.isPublished = Boolean(body.isPublished);
      if (body.isFeatured !== undefined) updateData.isFeatured = Boolean(body.isFeatured);
      if (body.isNew !== undefined) updateData.isNew = Boolean(body.isNew);
      if (body.isBestSeller !== undefined) updateData.isBestSeller = Boolean(body.isBestSeller);
      if (body.isLimitedDrop !== undefined) updateData.isLimitedDrop = Boolean(body.isLimitedDrop);

      const updated = await tx.product.update({
        where: { id },
        data: updateData,
      });

      if (
        body.price !== undefined &&
        Number.isFinite(updated.price) &&
        updated.price > 0 &&
        Math.abs(updated.price - existingProduct.price) >= 0.005
      ) {
        await tx.priceHistory.create({
          data: {
            productId: id,
            price: updated.price,
          },
        });
      }

      // Images update
      if (Array.isArray(body.images) && body.images.length > 0) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        for (let i = 0; i < body.images.length; i++) {
          const img = body.images[i];
          if (img.url && typeof img.url === "string" && img.url.trim()) {
            await tx.productImage.create({
              data: {
                productId: id,
                url: img.url.trim(),
                alt: img.alt || updated.name,
                viewType: img.viewType || (i === 0 ? "front" : "back"),
                sortOrder: i,
                isPrimary: img.isPrimary !== undefined ? img.isPrimary : i === 0,
              },
            });
          }
        }
      }

      // Variants update or create
      if (Array.isArray(body.variants)) {
        for (const variant of body.variants) {
          if (variant.id) {
            await tx.productVariant.update({
              where: { id: variant.id },
              data: {
                stock: variant.stock !== undefined ? Math.max(0, parseInt(variant.stock, 10) || 0) : undefined,
                price: variant.price !== undefined ? parseFloat(variant.price) : undefined,
                compareAtPrice: variant.compareAtPrice !== undefined ? (variant.compareAtPrice ? parseFloat(variant.compareAtPrice) : null) : undefined,
                size: variant.size || undefined,
                colorName: variant.colorName || undefined,
                colorHex: variant.colorHex || undefined,
                isActive: variant.isActive !== undefined ? Boolean(variant.isActive) : undefined,
              },
            });
          } else if (variant.size && variant.colorName) {
            const newVarSku =
              variant.sku ||
              `${updated.sku}-${String(variant.colorName).substring(0, 3).toUpperCase()}-${variant.size}-${Math.floor(10 + Math.random() * 89)}`;
            await tx.productVariant.create({
              data: {
                productId: id,
                sku: newVarSku,
                colorName: String(variant.colorName).trim(),
                colorHex: String(variant.colorHex || "#0A0A0A").trim(),
                size: String(variant.size).trim(),
                price: variant.price !== undefined ? parseFloat(variant.price) : updated.price,
                compareAtPrice: variant.compareAtPrice ? parseFloat(variant.compareAtPrice) : null,
                stock: Math.max(0, parseInt(variant.stock ?? 20, 10) || 0),
                isActive: variant.isActive !== undefined ? Boolean(variant.isActive) : true,
              },
            });
          }
        }
      }

      return updated;
    });

    // Record in AuditLog
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "Product",
      entityId: id,
      beforeState: { name: existingProduct.name, price: existingProduct.price },
      afterState: {
        name: result.name,
        price: result.price,
        isPublished: result.isPublished,
        variantCount: Array.isArray(body.variants) ? body.variants.length : undefined,
      },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    const rawRefreshed = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        collection: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ colorName: "asc" }, { size: "asc" }] },
      },
    });
    const refreshed = rawRefreshed
      ? {
          ...rawRefreshed,
          variants: [...rawRefreshed.variants].sort(
            (a, b) => a.colorName.localeCompare(b.colorName) || compareProductSizes(a.size, b.size)
          ),
        }
      : null;

    await invalidateProductCache({
      productId: id,
      slug: refreshed?.slug || existingProduct.slug,
    });
    if (
      refreshed &&
      refreshed.isNew &&
      refreshed.isPublished &&
      (!existingProduct.isNew || !existingProduct.isPublished || body.notifySubscribers === true)
    ) {
      const primaryImg =
        refreshed.images.find((i) => i.isPrimary)?.url || refreshed.images[0]?.url || null;
      void enqueueNewArrivalCampaign({
        productId: refreshed.id,
        productName: refreshed.name,
        slug: refreshed.slug,
        price: refreshed.price,
        imageUrl: primaryImg,
      }).catch(() => {});
    }
    try {
      revalidatePath("/");
      revalidatePath("/shop");
      revalidatePath(`/product/${refreshed?.slug || existingProduct.slug}`);
    } catch {}

    return NextResponse.json({ success: true, product: refreshed });
  } catch (error: any) {
    console.error("Update product failed:", error);
    return NextResponse.json({ message: error.message || "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = params;
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ message: "Product not found" }, { status: 404 });
    }

    await prisma.product.delete({ where: { id } });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "Product",
      entityId: id,
      beforeState: existing ? { name: existing.name, sku: existing.sku } : null,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    await invalidateProductCache({ productId: id, slug: existing.slug });
    try {
      revalidatePath("/");
      revalidatePath("/shop");
      revalidatePath(`/product/${existing.slug}`);
    } catch {}

    return NextResponse.json({ success: true, message: "Product deleted" });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || "Failed to delete product" }, { status: 500 });
  }
}
