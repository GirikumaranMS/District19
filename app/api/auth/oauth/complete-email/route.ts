import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { signToken } from "@/lib/auth/jwt";
import {
  getAppBaseUrl,
  getCookieValue,
  issueCustomerOAuthSession,
  OAUTH_PENDING_EMAIL_COOKIE,
  PendingOAuthProfile,
  resolveOrCreateOAuthUser,
  sanitizeReturnUrl,
  verifyOAuthCookieToken,
} from "@/lib/auth/oauth";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { getEmailVerificationHtml } from "@/lib/email/templates";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const pendingCookie = getCookieValue(req, OAUTH_PENDING_EMAIL_COOKIE);
    const pending = verifyOAuthCookieToken<PendingOAuthProfile>(pendingCookie);
    if (!pending) {
      return NextResponse.json(
        { message: "Your social sign-in session expired. Please try again." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ message: "Enter a valid email address." }, { status: 400 });
    }

    const clientIp = getClientIp(req);
    const rate = await checkEndpointRateLimit(`oauth_email:${clientIp}`, 5, 15);
    if (!rate.allowed) {
      return NextResponse.json(
        { message: "Too many attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    // Never link a self-typed unverified email into an existing password account
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        {
          message:
            "An account with this email already exists. Please sign in with your existing method.",
        },
        { status: 409 }
      );
    }

    const result = await resolveOrCreateOAuthUser(
      {
        provider: pending.provider,
        providerAccountId: pending.providerAccountId,
        email,
        emailVerified: false,
        name: pending.name,
        avatar: pending.avatar,
      },
      clientIp,
      req.headers.get("user-agent") || undefined
    );

    if (result.status !== "ok") {
      return NextResponse.json(
        { message: "Could not complete account creation." },
        { status: 400 }
      );
    }

    const verifyToken = signToken(
      {
        userId: result.userId,
        email: result.email,
        name: result.name,
        role: result.role,
        tokenVersion: result.tokenVersion,
        type: "email-verify",
      },
      "24h"
    );
    const baseUrl = getAppBaseUrl(req);
    const verifyUrl = `${baseUrl}/api/auth/verify-email?token=${encodeURIComponent(verifyToken)}`;
    await sendTransactionalEmail({
      to: result.email,
      subject: "Verify your District19 email address",
      html: getEmailVerificationHtml({ customerName: result.name, verifyUrl }),
    }).catch(() => {});

    const response = NextResponse.json({
      success: true,
      redirectUrl: sanitizeReturnUrl(pending.returnUrl, "/account"),
      user: {
        id: result.userId,
        name: result.name,
        email: result.email,
        emailVerified: false,
        role: result.role,
      },
    });
    return await issueCustomerOAuthSession(response, result, req, pending.provider);
  } catch (error) {
    console.error("Complete OAuth email error:", error);
    return NextResponse.json(
      { message: "Unable to complete sign-in." },
      { status: 500 }
    );
  }
}
