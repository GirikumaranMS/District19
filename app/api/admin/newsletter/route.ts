import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireManager } from "@/lib/auth/guards";

export async function GET(req: Request) {
  const auth = await requireManager(req);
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
