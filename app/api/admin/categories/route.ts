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

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  image: z.string().trim().max(600).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

const updateCategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  image: z.string().trim().max(600).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
});

export async function GET(req: Request) {
  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ success: true, categories });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = createCategorySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid category payload" },
      { status: 400 }
    );
  }

  try {
    const slug = slugify(parsed.data.slug || parsed.data.name);
    const category = await prisma.category.create({
      data: {
        name: parsed.data.name,
        slug,
        description: parsed.data.description || null,
        image: parsed.data.image || null,
        sortOrder: parsed.data.sortOrder,
      },
      include: { _count: { select: { products: true } } },
    });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "Category",
      entityId: category.id,
      afterState: { name: category.name, slug: category.slug },
    });
    await invalidateCatalogCaches();
    try {
      revalidatePath("/shop");
    } catch {}
    return NextResponse.json({ success: true, category });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ message: "A category with that name or slug already exists." }, { status: 409 });
    }
    return NextResponse.json({ message: "Failed to create category" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateCategorySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid category update" }, { status: 400 });
  }

  const { id, ...data } = parsed.data;
  try {
    const category = await prisma.category.update({
      where: { id },
      data,
      include: { _count: { select: { products: true } } },
    });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "Category",
      entityId: category.id,
      afterState: data,
    });
    await invalidateCatalogCaches();
    try {
      revalidatePath("/shop");
    } catch {}
    return NextResponse.json({ success: true, category });
  } catch {
    return NextResponse.json({ message: "Category not found" }, { status: 404 });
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
    return NextResponse.json({ message: "Category id is required" }, { status: 400 });
  }

  try {
    const productCount = await prisma.product.count({ where: { categoryId: id } });
    if (productCount > 0) {
      return NextResponse.json(
        { message: `Cannot delete category with ${productCount} assigned product(s). Reassign them first.` },
        { status: 400 }
      );
    }
    await prisma.category.delete({ where: { id } });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "Category",
      entityId: id,
    });
    await invalidateCatalogCaches();
    try {
      revalidatePath("/shop");
    } catch {}
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Category not found" }, { status: 404 });
  }
}
