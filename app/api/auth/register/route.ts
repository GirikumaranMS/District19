import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { hashPassword, signToken } from "@/lib/auth/jwt";
import { attachSessionCookie, createAuthenticatedSession } from "@/lib/auth/session-server";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { claimGuestOrdersForUser } from "@/lib/auth/claim-guest-orders";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { getEmailVerificationHtml, getWelcomeEmailHtml } from "@/lib/email/templates";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const clientIp = getClientIp(req);
    const body = await req.json();
    const { name, email, password, phone } = body;

    if (!name || !email || !password) {
      return NextResponse.json(
        { message: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { message: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    // Check and increment rate limit on registration attempts from IP
    const rateLimit = await checkEndpointRateLimit(`register:${clientIp}`, 10, 15);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { message: "Too many registration attempts. Please try again later." },
        { status: 429 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Hardcoded to strictly CUSTOMER role
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
        phone: phone?.trim() || null,
        role: "CUSTOMER",
        tokenVersion: 1,
        lastLoginAt: new Date(),
        lastLoginMethod: "password",
      },
    });

    await claimGuestOrdersForUser(user.id, user.email, user.phone);

    const { token, maxAgeSeconds } = await createAuthenticatedSession({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: "CUSTOMER",
        tokenVersion: 1,
      },
      req,
      loginMethod: "password",
      maxAgeSeconds: 24 * 60 * 60,
    });

    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
    const verifyToken = signToken(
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
    const verifyUrl = `${baseUrl}/api/auth/verify-email?token=${encodeURIComponent(verifyToken)}`;
    void Promise.allSettled([
      sendTransactionalEmail({
        to: user.email,
        subject: "Verify your District19 email address",
        html: getEmailVerificationHtml({ customerName: user.name, verifyUrl }),
      }),
      sendTransactionalEmail({
        to: user.email,
        subject: "Welcome to District19",
        html: getWelcomeEmailHtml({ customerName: user.name }),
      }),
    ]);

    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: "CUSTOMER",
      action: "CREATE",
      entity: "User",
      entityId: user.id,
      ipAddress: clientIp,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: false,
        role: user.role,
        phone: user.phone,
        hasPassword: true,
      },
    });

    // 24 hour session cookie for customer
    return attachSessionCookie(response, token, maxAgeSeconds);
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { message: "An error occurred during registration" },
      { status: 500 }
    );
  }
}
