import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { verifyPassword, signToken, getAuthCookieOptions } from "@/lib/auth/jwt";
import { checkRateLimit, recordFailedAttempt, resetFailedAttempts } from "@/lib/auth/rate-limiter";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { verifyTotpCode } from "@/lib/auth/totp";

export async function POST(req: Request) {
  try {
    // 1. CSRF Verification
    const csrfCheck = validateCsrf(req);
    if (!csrfCheck.isValid && csrfCheck.errorResponse) {
      return csrfCheck.errorResponse;
    }

    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || "";

    const body = await req.json();
    const { email, password, twoFactorCode } = body;

    if (!email || !password) {
      return NextResponse.json(
        { message: "Email and password are required" },
        { status: 400 }
      );
    }

    const cleanIdentifier = email.toLowerCase().trim();

    // 2. Rate Limiting Check (5 attempts per 15 min per IP/email)
    const rateLimit = await checkRateLimit(cleanIdentifier, clientIp);
    if (rateLimit.isLocked) {
      await createAuditLog({
        actorEmail: cleanIdentifier,
        action: "SECURITY_LOCKOUT",
        entity: "Auth",
        ipAddress: clientIp,
        userAgent,
      });

      return NextResponse.json(
        {
          message: rateLimit.message || "Account is temporarily locked. Please try again later.",
          code: "ACCOUNT_LOCKED",
          retryAfter: rateLimit.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    // 3. Find User
    const user = await prisma.user.findFirst({
      where: cleanIdentifier === "admin"
        ? { role: { in: ["SUPER_ADMIN", "ADMIN"] } }
        : { email: cleanIdentifier },
    });

    if (!user) {
      const failed = await recordFailedAttempt(cleanIdentifier, clientIp);
      return NextResponse.json(
        { message: failed.message },
        { status: 401 }
      );
    }

    // 4. Verify Password Hash
    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      const failed = await recordFailedAttempt(user.email, clientIp);
      return NextResponse.json(
        { message: failed.message },
        { status: 401 }
      );
    }

    // 5. 2FA Verification (if enabled for user e.g. SUPER_ADMIN)
    if (user.twoFactorEnabled && user.twoFactorSecret) {
      if (!twoFactorCode) {
        return NextResponse.json({
          requires2FA: true,
          message: "Two-factor authentication code required.",
        });
      }

      const is2FAValid = verifyTotpCode(user.twoFactorSecret, twoFactorCode);
      if (!is2FAValid) {
        return NextResponse.json(
          { message: "Invalid two-factor authentication code" },
          { status: 401 }
        );
      }
    }

    // 6. Reset Rate Limiter on successful credentials
    await resetFailedAttempts(user.email, clientIp);

    // 7. Session Duration: 8 hours for Admin/Staff sessions, 24 hours for customer
    const isAdminUser = ["SUPER_ADMIN", "MANAGER", "STAFF"].includes(user.role);
    const sessionExpiry = isAdminUser ? "8h" : "24h";
    const sessionMaxAgeSeconds = isAdminUser ? 8 * 60 * 60 : 24 * 60 * 60;

    const token = signToken(
      {
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      sessionExpiry
    );

    // 8. Record Login in AuditLog
    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "LOGIN",
      entity: "User",
      entityId: user.id,
      ipAddress: clientIp,
      userAgent,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar,
        twoFactorEnabled: user.twoFactorEnabled,
      },
    });

    // 9. Set hardened httpOnly cookie
    const cookieOptions = getAuthCookieOptions(sessionMaxAgeSeconds);
    response.cookies.set("d19_token", token, cookieOptions);

    return response;
  } catch (error: any) {
    console.error("Login route error:", error);
    return NextResponse.json(
      { message: "An unexpected error occurred during authentication" },
      { status: 500 }
    );
  }
}
