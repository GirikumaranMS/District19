import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [sections, heroSlidesBlock] = await Promise.all([
      prisma.homepageSection.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.contentBlock.findUnique({
        where: { blockKey: "hero_slides" },
      }),
    ]);

    let heroSlides = [];
    if (heroSlidesBlock?.content) {
      try {
        heroSlides = JSON.parse(heroSlidesBlock.content);
      } catch {}
    }

    return NextResponse.json({ sections, heroSlides });
  } catch (error) {
    return NextResponse.json({ sections: [], heroSlides: [] });
  }
}

export async function PUT(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireAdminOnly(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const { sectionKey, title, subtitle, content, imageUrl, linkUrl, slides } = body;

    if (!sectionKey) {
      return NextResponse.json({ message: "sectionKey is required" }, { status: 400 });
    }

    if (sectionKey === "hero_slides") {
      const slidesContent = Array.isArray(slides) ? JSON.stringify(slides) : (content || "[]");
      const existingBlock = await prisma.contentBlock.findUnique({ where: { blockKey: "hero_slides" } });
      const nextVersion = (existingBlock?.version || 0) + 1;
      const updatedBlock = await prisma.$transaction(async (tx) => {
        const blk = await tx.contentBlock.upsert({
          where: { blockKey: "hero_slides" },
          update: {
            title: title || "Hero Carousel Slides",
            content: slidesContent,
            version: nextVersion,
          },
          create: {
            blockKey: "hero_slides",
            title: title || "Hero Carousel Slides",
            content: slidesContent,
            version: 1,
          },
        });
        await tx.contentBlockRevision.create({
          data: {
            contentBlockId: blk.id,
            version: blk.version,
            content: slidesContent,
            updatedBy: auth.user.email,
            changeSummary: `Updated hero_slides v${blk.version}`,
          },
        });
        return blk;
      });

      await createAuditLog({
        adminActorId: auth.user.adminUserId,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "UPDATE",
        entity: "ContentBlock",
        entityId: "hero_slides",
        afterState: { version: updatedBlock.version, count: Array.isArray(slides) ? slides.length : "custom" },
      });

      return NextResponse.json({ success: true, block: updatedBlock });
    }

    const previous = await prisma.homepageSection.findUnique({ where: { sectionKey } });

    const updated = await prisma.homepageSection.upsert({
      where: { sectionKey },
      update: { title, subtitle, content, imageUrl, linkUrl },
      create: { sectionKey, title, subtitle, content, imageUrl, linkUrl },
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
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

export async function POST(req: Request) {
  return PUT(req);
}
