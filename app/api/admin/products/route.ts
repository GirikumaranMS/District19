import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { slugify } from "@/lib/utils";
import { requireStaff, requireManager } from "@/lib/auth/guards";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";

export async function GET(req: Request) {
  try {
    const auth = await requireStaff(req);
    if (auth.errorResponse) return auth.errorResponse;

    const products = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        category: true,
        collection: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ colorName: "asc" }, { size: "asc" }] },
        _count: { select: { reviews: true } },
      },
    });

    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    // Staff cannot perform Manager action
    const auth = await requireManager(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const {
      name,
      sku,
      description,
      shortDescription,
      material,
      fit,
      careInstructions,
      price,
      compareAtPrice,
      costPrice,
      categoryId,
      collectionId,
      tags,
      isFeatured = false,
      isNew = true,
      isBestSeller = false,
      isLimitedDrop = false,
      images = [],
      colors = ["Obsidian Black"],
      sizes = ["S", "M", "L", "XL"],
    } = body;

    if (!name || !price) {
      return NextResponse.json({ message: "Name and Price are required" }, { status: 400 });
    }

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
          price: parseFloat(price),
          compareAtPrice: compareAtPrice ? parseFloat(compareAtPrice) : null,
          costPrice: costPrice ? parseFloat(costPrice) : null,
          categoryId: categoryId || null,
          collectionId: collectionId || null,
          tags: tags || "",
          isFeatured,
          isNew,
          isBestSeller,
          isLimitedDrop,
        },
      });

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
              price: parseFloat(price),
              compareAtPrice: compareAtPrice ? parseFloat(compareAtPrice) : null,
              stock: 50,
              isActive: true,
            },
          });
        }
      }

      return created;
    });

    // Record in AuditLog
    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "Product",
      entityId: product.id,
      afterState: { name: product.name, price: product.price, sku: product.sku },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, product });
  } catch (error: any) {
    console.error("Create product failed:", error);
    return NextResponse.json({ message: error.message || "Failed to create product" }, { status: 500 });
  }
}
