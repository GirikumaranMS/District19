import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireManagerAccess } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { slugify } from "@/lib/utils";
import { invalidateCatalogCaches } from "@/lib/cache/redis";

export const dynamic = "force-dynamic";

const createCollectionSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(140).optional(),
  tagline: z.string().trim().max(240).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  bannerImage: z.string().trim().max(600).optional().nullable(),
  isFeatured: z.boolean().optional().default(true),
});

const updateCollectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(240).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  bannerImage: z.string().trim().max(600).optional().nullable(),
  isFeatured: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const collections = await prisma.collection.findMany({
    orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ success: true, collections });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = createCollectionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid collection payload" },
      { status: 400 }
    );
  }

  try {
    const slug = slugify(parsed.data.slug || parsed.data.name);
    const collection = await prisma.collection.create({
      data: {
        name: parsed.data.name,
        slug,
        tagline: parsed.data.tagline || null,
        description: parsed.data.description || null,
        bannerImage: parsed.data.bannerImage || null,
        isFeatured: parsed.data.isFeatured,
      },
      include: { _count: { select: { products: true } } },
    });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "Collection",
      entityId: collection.id,
      afterState: { name: collection.name, slug: collection.slug },
    });
    await invalidateCatalogCaches();
    try {
      revalidatePath("/collections");
    } catch {}
    return NextResponse.json({ success: true, collection });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ message: "A collection with that name or slug already exists." }, { status: 409 });
    }
    return NextResponse.json({ message: "Failed to create collection" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateCollectionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid collection update" }, { status: 400 });
  }

  const { id, ...data } = parsed.data;
  try {
    const collection = await prisma.collection.update({
      where: { id },
      data,
      include: { _count: { select: { products: true } } },
    });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "Collection",
      entityId: collection.id,
      afterState: data,
    });
    await invalidateCatalogCaches();
    try {
      revalidatePath("/collections");
    } catch {}
    return NextResponse.json({ success: true, collection });
  } catch {
    return NextResponse.json({ message: "Collection not found" }, { status: 404 });
  }
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ message: "Collection id is required" }, { status: 400 });
  }

  try {
    const productCount = await prisma.product.count({ where: { collectionId: id } });
    if (productCount > 0) {
      return NextResponse.json(
        { message: `Cannot delete collection with ${productCount} linked product(s). Unlink them first.` },
        { status: 400 }
      );
    }
    await prisma.collection.delete({ where: { id } });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "Collection",
      entityId: id,
    });
    await invalidateCatalogCaches();
    try {
      revalidatePath("/collections");
    } catch {}
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Collection not found" }, { status: 404 });
  }
}
