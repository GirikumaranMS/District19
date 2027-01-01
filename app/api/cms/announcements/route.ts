import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export async function GET() {
  try {
    const announcements = await prisma.announcement.findMany({
      where: { isActive: true },
      orderBy: { priority: "desc" },
    });
    return NextResponse.json({ announcements });
  } catch (error) {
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

    if (!text) {
      return NextResponse.json({ message: "Announcement text is required" }, { status: 400 });
    }

    const announcement = await prisma.announcement.create({
      data: {
        text,
        link: link || "/shop",
        isActive: isActive !== undefined ? isActive : true,
        priority: priority || 0,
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
  } catch (error) {
    return NextResponse.json({ message: "Failed to create announcement" }, { status: 500 });
  }
}
