import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export async function GET(req: Request) {
  try {
    const auth = await requireAuth(req, "CUSTOMER");
    if (auth.errorResponse) {
      return NextResponse.json(
        { user: null, message: "Authentication required", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate, private" } }
      );
    }

    const userRow = await prisma.user.findUnique({
      where: { id: auth.user.userId },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        role: true,
        phone: true,
        avatar: true,
        twoFactorEnabled: true,
        passwordHash: true,
        lastLoginMethod: true,
      },
    });

    if (!userRow) {
      return NextResponse.json(
        { user: null, message: "Authentication required", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      emailVerified: userRow.emailVerified,
      role: userRow.role,
      phone: userRow.phone,
      avatar: userRow.avatar,
      twoFactorEnabled: userRow.twoFactorEnabled,
      hasPassword: Boolean(userRow.passwordHash),
      lastLoginMethod: userRow.lastLoginMethod,
    };

    return NextResponse.json(
      { user },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, private" } }
    );
  } catch (error) {
    return NextResponse.json(
      { user: null, message: "Authentication required", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireAuth(req, "CUSTOMER");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const { name, phone } = body;

    const previousUser = await prisma.user.findUnique({
      where: { id: auth.user.userId },
      select: { name: true, phone: true },
    });

    const updatedUser = await prisma.user.update({
      where: { id: auth.user.userId },
      data: {
        name: name || undefined,
        phone: phone || undefined,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        avatar: true,
      },
    });

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "User",
      entityId: auth.user.userId,
      beforeState: previousUser,
      afterState: { name: updatedUser.name, phone: updatedUser.phone },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error: any) {
    return NextResponse.json({ message: "Failed to update profile." }, { status: 500 });
  }
}
