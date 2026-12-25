import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export async function GET(req: Request) {
  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const user = await prisma.user.findUnique({
    where: { id: auth.user.userId },
    select: {
      passwordHash: true,
      emailVerified: true,
      oauthAccounts: {
        select: {
          id: true,
          provider: true,
          email: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ message: "Account not found." }, { status: 404 });
  }

  return NextResponse.json({
    hasPassword: Boolean(user.passwordHash),
    emailVerified: user.emailVerified,
    accounts: user.oauthAccounts,
    providersConfigured: {
      google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      facebook: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
    },
  });
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const url = new URL(req.url);
  const provider = (url.searchParams.get("provider") || "").trim().toLowerCase();
  if (provider !== "google" && provider !== "facebook") {
    return NextResponse.json({ message: "Invalid OAuth provider." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.user.userId },
    select: {
      id: true,
      email: true,
      role: true,
      passwordHash: true,
      oauthAccounts: { select: { id: true, provider: true } },
    },
  });

  if (!user) {
    return NextResponse.json({ message: "Account not found." }, { status: 404 });
  }

  const remainingMethods =
    (user.passwordHash ? 1 : 0) +
    user.oauthAccounts.filter((a) => a.provider !== provider).length;
  if (remainingMethods < 1) {
    return NextResponse.json(
      {
        message:
          "Cannot unlink your only sign-in method. Set a password or link another provider first.",
      },
      { status: 400 }
    );
  }

  await prisma.oAuthAccount.deleteMany({
    where: { userId: user.id, provider },
  });

  await createAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: "DELETE",
    entity: "OAuthAccount",
    afterState: { unlinkedProvider: provider },
    userAgent: req.headers.get("user-agent") || undefined,
  });

  return NextResponse.json({ success: true });
}
