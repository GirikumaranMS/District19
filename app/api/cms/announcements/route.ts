import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { ensureAnnouncementsSeeded } from "@/lib/cms/content-service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await ensureAnnouncementsSeeded().catch(() => {});
    const { searchParams } = new URL(req.url);
    const includeAll = searchParams.get("all") === "1";

    if (includeAll) {
      const auth = await requireAdminOnly(req);
      if (auth.errorResponse) return auth.errorResponse;
      const announcements = await prisma.announcement.findMany({
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      });
      return NextResponse.json({ announcements });
    }

    const announcements = await prisma.announcement.findMany({
      where: { isActive: true },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ announcements });
  } catch {
    return NextResponse.json({ announcements: [] });
  }
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireAdminOnly(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { text, link, isActive, priority } = await req.json();

    if (!text || !String(text).trim()) {
      return NextResponse.json({ message: "Announcement text is required" }, { status: 400 });
    }

    const announcement = await prisma.announcement.create({
      data: {
        text: String(text).trim().slice(0, 300),
        link: link ? String(link).trim().slice(0, 300) : "/shop",
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        priority: Number.isFinite(Number(priority)) ? Number(priority) : 0,
      },
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "ContentBlock",
      entityId: announcement.id,
      afterState: announcement,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, announcement });
  } catch {
    return NextResponse.json({ message: "Failed to create announcement" }, { status: 500 });
  }
}
