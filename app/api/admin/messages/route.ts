import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";

const updateMsgSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["UNREAD", "READ", "REPLIED"]).optional(),
  replyText: z.string().trim().max(4000).optional().nullable(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const messages = await prisma.contactMessage.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ success: true, messages });
  } catch (error) {
    console.error("Failed to fetch messages:", error);
    return NextResponse.json({ message: "Failed to fetch messages" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateMsgSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid message update" }, { status: 400 });
  }

  try {
    const updated = await prisma.contactMessage.update({
      where: { id: parsed.data.id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.replyText !== undefined ? { replyText: parsed.data.replyText } : {}),
      },
    });
    return NextResponse.json({ success: true, messageItem: updated });
  } catch {
    return NextResponse.json({ message: "Message not found" }, { status: 404 });
  }
}
