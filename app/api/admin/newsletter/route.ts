import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";

const subSchema = z.object({
  email: z.string().trim().email("Valid email is required").max(254),
  isActive: z.boolean().optional().default(true),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const subscribers = await prisma.newsletterSubscriber.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    return NextResponse.json({ success: true, subscribers });
  } catch (error) {
    console.error("Failed to fetch newsletter subscribers:", error);
    return NextResponse.json({ message: "Failed to fetch subscribers" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = subSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid subscriber email" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const subscriber = await prisma.newsletterSubscriber.upsert({
    where: { email },
    update: { isActive: parsed.data.isActive },
    create: { email, isActive: parsed.data.isActive },
  });
  return NextResponse.json({ success: true, subscriber });
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => ({}));
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id || typeof body?.isActive !== "boolean") {
    return NextResponse.json({ message: "Subscriber id and isActive boolean required" }, { status: 400 });
  }

  try {
    const subscriber = await prisma.newsletterSubscriber.update({
      where: { id },
      data: { isActive: body.isActive },
    });
    return NextResponse.json({ success: true, subscriber });
  } catch {
    return NextResponse.json({ message: "Subscriber not found" }, { status: 404 });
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
    return NextResponse.json({ message: "Subscriber id is required" }, { status: 400 });
  }

  try {
    await prisma.newsletterSubscriber.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Subscriber not found" }, { status: 404 });
  }
}
