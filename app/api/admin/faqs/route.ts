import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { ensureFaqsSeeded } from "@/lib/cms/content-service";

export const dynamic = "force-dynamic";

const ALLOWED_FAQ_CATEGORIES = [
  "GENERAL",
  "GARMENTS",
  "CUSTOM_STUDIO",
  "SHIPPING",
  "PAYMENTS",
  "RETURNS",
] as const;

const createFaqSchema = z.object({
  question: z.string().trim().min(5, "Question must be at least 5 characters").max(400),
  answer: z.string().trim().min(5, "Answer must be at least 5 characters").max(4000),
  category: z.enum(ALLOWED_FAQ_CATEGORIES).optional().default("GENERAL"),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  showOnHome: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

const updateFaqSchema = z.object({
  id: z.string().min(1),
  question: z.string().trim().min(5).max(400).optional(),
  answer: z.string().trim().min(5).max(4000).optional(),
  category: z.enum(ALLOWED_FAQ_CATEGORIES).optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  showOnHome: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await ensureFaqsSeeded();
    const faqs = await prisma.faqItem.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({ success: true, faqs });
  } catch (error) {
    console.error("Failed to load admin FAQs:", error);
    return NextResponse.json({ message: "Failed to load FAQs" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = createFaqSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid FAQ payload" },
      { status: 400 }
    );
  }

  try {
    const faq = await prisma.faqItem.create({ data: parsed.data });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "FaqItem",
      entityId: faq.id,
      afterState: { question: faq.question, category: faq.category },
    });
    return NextResponse.json({ success: true, faq });
  } catch (error) {
    console.error("Create FAQ error:", error);
    return NextResponse.json({ message: "Failed to create FAQ" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateFaqSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid FAQ update payload" },
      { status: 400 }
    );
  }

  const { id, ...data } = parsed.data;
  try {
    const faq = await prisma.faqItem.update({
      where: { id },
      data,
    });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "FaqItem",
      entityId: faq.id,
      afterState: data,
    });
    return NextResponse.json({ success: true, faq });
  } catch {
    return NextResponse.json({ message: "FAQ item not found" }, { status: 404 });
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
    return NextResponse.json({ message: "FAQ id is required" }, { status: 400 });
  }

  try {
    await prisma.faqItem.delete({ where: { id } });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "FaqItem",
      entityId: id,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "FAQ item not found" }, { status: 404 });
  }
}
