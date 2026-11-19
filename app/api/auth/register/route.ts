import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { hashPassword, signToken, getAuthCookieOptions } from "@/lib/auth/jwt";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp, checkRateLimit } from "@/lib/auth/rate-limiter";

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

    // Check rate limit on registration attempts from IP
    const rateLimit = await checkRateLimit(`register:${cleanEmail}`, clientIp);
    if (rateLimit.isLocked) {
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
      },
    });

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: "CUSTOMER",
      tokenVersion: 1,
    });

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
        role: user.role,
        phone: user.phone,
      },
    });

    // 24 hour session cookie for customer
    const cookieOptions = getAuthCookieOptions(24 * 60 * 60);
    response.cookies.set("d19_token", token, cookieOptions);

    return response;
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { message: "An error occurred during registration" },
      { status: 500 }
    );
  }
}
