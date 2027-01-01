import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawTicket = (searchParams.get("ticket") || "").trim().replace(/^#+/, "").toUpperCase();

  if (!rawTicket) {
    return NextResponse.json({ message: "Ticket number is required." }, { status: 400 });
  }

  const msg = await prisma.contactMessage.findFirst({
    where: {
      ticketNumber: { equals: rawTicket, mode: "insensitive" },
    },
    select: {
      id: true,
      ticketNumber: true,
      fullName: true,
      subject: true,
      message: true,
      status: true,
      replyText: true,
      repliedAt: true,
      createdAt: true,
    },
  });

  if (!msg) {
    return NextResponse.json({ message: "Ticket not found." }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    ticket: {
      ticketNumber: msg.ticketNumber,
      customerFirstName: msg.fullName.trim().split(/\s+/)[0] || "Customer",
      subject: msg.subject,
      question: msg.message,
      status: msg.status,
      replyText: msg.replyText,
      repliedAt: msg.repliedAt,
      createdAt: msg.createdAt,
    },
  });
}
