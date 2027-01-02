import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { slugify } from "@/lib/utils";
import { ensureLookbookSeeded } from "@/lib/cms/content-service";

export const dynamic = "force-dynamic";

const createLookbookSchema = z.object({
  title: z.string().trim().min(2).max(120),
  caption: z.string().trim().min(2).max(200),
  imageUrl: z.string().trim().min(1).max(600),
  href: z.string().trim().min(1).max(400).optional().default("/customize"),
  layout: z.enum(["hero", "square", "wide"]).optional().default("square"),
  overlayId: z.string().trim().max(80).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

const updateLookbookSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(2).max(120).optional(),
  caption: z.string().trim().min(2).max(200).optional(),
  imageUrl: z.string().trim().min(1).max(600).optional(),
  href: z.string().trim().min(1).max(400).optional(),
  layout: z.enum(["hero", "square", "wide"]).optional(),
  overlayId: z.string().trim().max(80).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await ensureLookbookSeeded();
    const items = await prisma.lookbookItem.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({ success: true, items });
  } catch (error) {
    console.error("Failed to fetch admin lookbook:", error);
    return NextResponse.json({ message: "Failed to fetch lookbook" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = createLookbookSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid lookbook item" },
      { status: 400 }
    );
  }

  try {
    const slug = `${slugify(parsed.data.title)}-${Math.floor(100 + Math.random() * 900)}`;
    const item = await prisma.lookbookItem.create({
      data: {
        ...parsed.data,
        slug,
      },
    });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "LookbookItem",
      entityId: item.id,
      afterState: { title: item.title, slug: item.slug },
    });
    try {
      revalidatePath("/");
    } catch {}
    return NextResponse.json({ success: true, item });
  } catch (error) {
    console.error("Create lookbook item error:", error);
    return NextResponse.json({ message: "Failed to create lookbook item" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateLookbookSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid lookbook update" },
      { status: 400 }
    );
  }

  const { id, ...data } = parsed.data;
  try {
    const item = await prisma.lookbookItem.update({
      where: { id },
      data,
    });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "LookbookItem",
      entityId: item.id,
      afterState: data,
    });
    try {
      revalidatePath("/");
    } catch {}
    return NextResponse.json({ success: true, item });
  } catch {
    return NextResponse.json({ message: "Lookbook item not found" }, { status: 404 });
  }
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ message: "Lookbook id is required" }, { status: 400 });
  }

  try {
    await prisma.lookbookItem.delete({ where: { id } });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "LookbookItem",
      entityId: id,
    });
    try {
      revalidatePath("/");
    } catch {}
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Lookbook item not found" }, { status: 404 });
  }
}
