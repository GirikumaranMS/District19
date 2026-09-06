import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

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
    const { text, link, isActive, priority } = await req.json();
    const announcement = await prisma.announcement.create({
      data: {
        text,
        link: link || "/shop",
        isActive: isActive !== undefined ? isActive : true,
        priority: priority || 0,
      },
    });
    return NextResponse.json({ success: true, announcement });
  } catch (error) {
    return NextResponse.json({ message: "Failed to create announcement" }, { status: 500 });
  }
}
