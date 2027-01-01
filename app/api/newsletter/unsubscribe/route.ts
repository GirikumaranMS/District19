import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { verifyUnsubscribeToken } from "@/lib/email/queue";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp } from "@/lib/auth/rate-limiter";

export const dynamic = "force-dynamic";

async function processUnsubscribe(email: string, req: Request) {
  const normalized = email.trim().toLowerCase();

  await Promise.all([
    prisma.newsletterSubscriber.updateMany({
      where: { email: normalized },
      data: { isActive: false },
    }),
    prisma.user.updateMany({
      where: { email: normalized },
      data: { marketingOptIn: false },
    }),
  ]);

  const domain = normalized.split("@")[1] || "unknown";
  await createAuditLog({
    action: "UPDATE",
    entity: "Newsletter",
    entityId: "unsubscribe",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent") || undefined,
    afterState: { emailDomain: domain, marketingOptIn: false },
  }).catch(() => {});
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = (searchParams.get("token") || "").trim();

  if (!token) {
    return NextResponse.json({ success: false, message: "Missing unsubscribe token." }, { status: 400 });
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return NextResponse.json({ success: false, message: "Invalid or expired unsubscribe link." }, { status: 400 });
  }

  await processUnsubscribe(email, req);

  return NextResponse.json({
    success: true,
    email,
    message: "You have been unsubscribed from District19 New Arrivals emails.",
  });
}

// Supports RFC 8058 One-Click Unsubscribe POST as well as JSON body
export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  let token = (searchParams.get("token") || "").trim();

  if (!token) {
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      if (typeof body?.token === "string") token = body.token.trim();
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = await req.formData().catch(() => null);
      const t = form?.get("token");
      if (typeof t === "string") token = t.trim();
    }
  }

  if (!token) {
    return NextResponse.json({ success: false, message: "Missing unsubscribe token." }, { status: 400 });
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return NextResponse.json({ success: false, message: "Invalid unsubscribe token." }, { status: 400 });
  }

  await processUnsubscribe(email, req);

  return NextResponse.json({
    success: true,
    email,
    message: "Unsubscribed successfully.",
  });
}
