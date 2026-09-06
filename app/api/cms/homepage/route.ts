import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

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
    const { sectionKey, title, subtitle, content, imageUrl, linkUrl } = await req.json();

    const updated = await prisma.homepageSection.upsert({
      where: { sectionKey },
      update: { title, subtitle, content, imageUrl, linkUrl },
      create: { sectionKey, title, subtitle, content, imageUrl, linkUrl },
    });

    return NextResponse.json({ success: true, section: updated });
  } catch (error) {
    return NextResponse.json({ message: "Failed to update homepage section" }, { status: 500 });
  }
}
