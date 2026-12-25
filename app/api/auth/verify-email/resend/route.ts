import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { signToken } from "@/lib/auth/jwt";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { validateCsrf } from "@/lib/security/csrf";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { getEmailVerificationHtml } from "@/lib/email/templates";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const clientIp = getClientIp(req);
  const rate = await checkEndpointRateLimit(`verify_resend:${auth.user.userId}:${clientIp}`, 3, 15);
  if (!rate.allowed) {
    return NextResponse.json(
      { message: "Please wait a few minutes before requesting another verification email." },
      { status: 429 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.user.userId },
    select: { id: true, name: true, email: true, role: true, tokenVersion: true, emailVerified: true },
  });
  if (!user) {
    return NextResponse.json({ message: "Account not found." }, { status: 404 });
  }
  if (user.emailVerified) {
    return NextResponse.json({ success: true, alreadyVerified: true, message: "Email is already verified." });
  }

  const token = signToken(
    {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion,
      type: "email-verify",
    },
    "24h"
  );
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const verifyUrl = `${baseUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}`;

  await sendTransactionalEmail({
    to: user.email,
    subject: "Verify your District19 email address",
    html: getEmailVerificationHtml({ customerName: user.name, verifyUrl }),
  });

  return NextResponse.json({
    success: true,
    message: "Verification email dispatched.",
    verifyUrl: process.env.NODE_ENV !== "production" ? verifyUrl : undefined,
  });
}
