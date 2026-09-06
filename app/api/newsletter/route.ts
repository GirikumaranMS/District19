import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (!email || !email.includes("@")) {
      return NextResponse.json({ message: "Valid email address is required" }, { status: 400 });
    }

    await prisma.newsletterSubscriber.upsert({
      where: { email: email.toLowerCase().trim() },
      update: { isActive: true },
      create: { email: email.toLowerCase().trim() },
    });

    return NextResponse.json({
      success: true,
      message: "You have joined District19 priority list. Welcome coupon sent!",
    });
  } catch (error) {
    return NextResponse.json({ message: "Failed to join newsletter" }, { status: 500 });
  }
}
