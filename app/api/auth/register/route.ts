import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { hashPassword, signToken } from "@/lib/auth/jwt";
import { attachSessionCookie, createAuthenticatedSession } from "@/lib/auth/session-server";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { claimGuestOrdersForUser } from "@/lib/auth/claim-guest-orders";
import { createSupabaseAdminClient, isSupabaseAuthConfigured } from "@/lib/auth/supabase";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { buildWelcomeEmail, getEmailVerificationHtml } from "@/lib/email/templates";
import { EMAIL_PRIORITY, enqueueEmail } from "@/lib/email/queue";
import { z } from "zod";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name (at least 2 characters).").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z
    .string()
    .min(8, "Password is too short — use at least 8 characters with letters and numbers.")
    .regex(/[A-Za-z]/, "Password is too weak — add at least one letter.")
    .regex(/[0-9]/, "Password is too weak — add at least one number."),
  phone: z.string().trim().max(40).optional(),
});

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const clientIp = getClientIp(req);
    const parsed = registerSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return NextResponse.json(
        { code: "INVALID_REGISTRATION", message: issue?.message || "Check your details and try again." },
        { status: 400 }
      );
    }

    const { name, email, password, phone } = parsed.data;

    const cleanEmail = email.toLowerCase();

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
        { code: "EMAIL_ALREADY_REGISTERED", message: "An account with this email already exists. Sign in instead." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    let supabaseUserId: string | null = null;
    if (isSupabaseAuthConfigured() && process.env.NODE_ENV !== "test") {
      try {
        const sbAdmin = createSupabaseAdminClient();
        if (sbAdmin) {
          const { data: sbCreated } = await sbAdmin.auth.admin.createUser({
            email: cleanEmail,
            password,
            email_confirm: false,
            user_metadata: {
              full_name: name.trim(),
              ...(phone?.trim() ? { phone: phone.trim() } : {}),
            },
          });
          supabaseUserId = sbCreated?.user?.id ?? null;
        }
      } catch {
        // Non-blocking sync: Prisma registration proceeds cleanly even if Supabase admin sync skips
      }
    }

    // Hardcoded to strictly CUSTOMER role
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
        supabaseUserId,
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
      maxAgeSeconds: 7 * 24 * 60 * 60,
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
    const welcomeEmail = buildWelcomeEmail({ name: user.name });
    void Promise.allSettled([
      sendTransactionalEmail({
        to: user.email,
        subject: "Verify your District19 email address",
        html: getEmailVerificationHtml({ name: user.name, verifyUrl }),
      }),
      enqueueEmail({
        idempotencyKey: `welcome:${user.id}`,
        type: "WELCOME",
        category: "AUTH",
        priority: EMAIL_PRIORITY.AUTH,
        recipient: user.email,
        subject: welcomeEmail.subject,
        html: welcomeEmail.html,
        text: welcomeEmail.text,
        payloadMeta: { userId: user.id },
        relatedEntity: "User",
        relatedEntityId: user.id,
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
    const errorCode = (error as { code?: string })?.code;
    if (errorCode === "P2002") {
      return NextResponse.json(
        { code: "EMAIL_ALREADY_REGISTERED", message: "An account with this email already exists. Sign in instead." },
        { status: 409 }
      );
    }
    if (errorCode === "P1001" || errorCode === "P1002" || errorCode === "P2021") {
      console.error("Registration DB failure:", errorCode);
      return NextResponse.json(
        {
          code: "DATABASE_UNAVAILABLE",
          message: "Account service is temporarily unavailable. Please try again in a moment.",
        },
        { status: 503 }
      );
    }
    console.error(
      "Registration request failed:",
      error instanceof Error ? `${error.name}${errorCode ? ` (${errorCode})` : ""}` : "unknown error"
    );
    return NextResponse.json(
      { code: "REGISTRATION_UNAVAILABLE", message: "We couldn't create your account right now. Please try again." },
      { status: 500 }
    );
  }
}
