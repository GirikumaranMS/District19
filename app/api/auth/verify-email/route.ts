import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { verifyToken } from "@/lib/auth/jwt";
import { claimGuestOrdersForUser } from "@/lib/auth/claim-guest-orders";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";

async function confirmEmailToken(token: string) {
  const payload = verifyToken(token);
  if (!payload || payload.type !== "email-verify" || !payload.userId) {
    return { error: "Verification link is invalid or has expired." };
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      emailVerified: true,
      tokenVersion: true,
    },
  });

  if (!user || !user.isActive) {
    return { error: "Account not found or inactive." };
  }
  if (user.email.toLowerCase() !== payload.email.toLowerCase()) {
    return { error: "Verification token does not match current account email." };
  }

  if (!user.emailVerified) {
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });
    await claimGuestOrdersForUser(user.id, user.email, user.phone);
    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "UPDATE",
      entity: "User",
      entityId: user.id,
      afterState: { emailVerified: true },
    });
  }

  return { ok: true };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") || "";
  const appBase = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/$/, "");
  const res = await confirmEmailToken(token);

  if (res.error) {
    return NextResponse.redirect(`${appBase}/account/profile?verify_error=${encodeURIComponent(res.error)}`);
  }
  return NextResponse.redirect(`${appBase}/account/profile?verified=1`);
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const body = await req.json().catch(() => ({}));
  const token = typeof body?.token === "string" ? body.token : "";
  const res = await confirmEmailToken(token);
  if (res.error) {
    return NextResponse.json({ message: res.error }, { status: 400 });
  }
  return NextResponse.json({ success: true, emailVerified: true });
}
