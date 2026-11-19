import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireManager } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export async function GET() {
  try {
    const sections = await prisma.homepageSection.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ sections });
  } catch (error) {
    return NextResponse.json({ sections: [] });
  }
}

export async function PUT(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManager(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { sectionKey, title, subtitle, content, imageUrl, linkUrl } = await req.json();

    if (!sectionKey) {
      return NextResponse.json({ message: "sectionKey is required" }, { status: 400 });
    }

    const previous = await prisma.homepageSection.findUnique({ where: { sectionKey } });

    const updated = await prisma.homepageSection.upsert({
      where: { sectionKey },
      update: { title, subtitle, content, imageUrl, linkUrl },
      create: { sectionKey, title, subtitle, content, imageUrl, linkUrl },
    });

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "ContentBlock",
      entityId: sectionKey,
      beforeState: previous,
      afterState: updated,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, section: updated });
  } catch (error) {
    return NextResponse.json({ message: "Failed to update homepage section" }, { status: 500 });
  }
}
