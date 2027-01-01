import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";

const noteSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (id.startsWith("guest-")) {
      return NextResponse.json(
        { message: "Notes require a registered customer account." },
        { status: 400 }
      );
    }

    const json = await req.json().catch(() => null);
    const parsed = noteSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ message: "Note text is required." }, { status: 400 });
    }

    const note = await prisma.customerNote.create({
      data: {
        userId: id,
        authorName: auth.user.name || auth.user.email,
        authorEmail: auth.user.email,
        body: parsed.data.body,
      },
    });

    return NextResponse.json({ note }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("CRM note creation error:", error);
    return NextResponse.json({ message: "Failed to save note" }, { status: 500 });
  }
}
