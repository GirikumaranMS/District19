import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/jwt";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";

// GET: List all administrators and staff (SUPER_ADMIN only)
export async function GET(req: Request) {
  const auth = await requireSuperAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const adminUsers = await prisma.user.findMany({
      where: {
        role: { in: ["SUPER_ADMIN", "MANAGER", "STAFF"] },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        twoFactorEnabled: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, users: adminUsers });
  } catch (error: any) {
    console.error("Failed to fetch admin users:", error);
    return NextResponse.json(
      { message: "Failed to fetch admin users" },
      { status: 500 }
    );
  }
}

// POST: Create a new admin or staff user (SUPER_ADMIN only)
export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireSuperAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { name, email, password, role = "STAFF", phone } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json(
        { message: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existing) {
      return NextResponse.json(
        { message: "A user with this email already exists" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const validRoles = ["SUPER_ADMIN", "MANAGER", "STAFF"];
    const targetRole = validRoles.includes(role) ? role : "STAFF";

    const newUser = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
        role: targetRole,
        phone: phone?.trim() || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "User",
      entityId: newUser.id,
      afterState: { email: newUser.email, role: newUser.role, name: newUser.name },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: `User ${newUser.email} (${newUser.role}) created successfully.`,
      user: newUser,
    });
  } catch (error: any) {
    console.error("Failed to create admin user:", error);
    return NextResponse.json(
      { message: "Failed to create admin user" },
      { status: 500 }
    );
  }
}

// PUT: Update admin user password or details (SUPER_ADMIN only)
export async function PUT(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireSuperAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { userId, name, email, password, role } = await req.json();

    if (!userId) {
      return NextResponse.json(
        { message: "User ID is required" },
        { status: 400 }
      );
    }

    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (email) updateData.email = email.toLowerCase().trim();
    if (role && ["SUPER_ADMIN", "MANAGER", "STAFF"].includes(role)) {
      updateData.role = role;
    }
    if (password && password.trim().length >= 6) {
      updateData.passwordHash = await hashPassword(password.trim());
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        updatedAt: true,
      },
    });

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "User",
      entityId: userId,
      afterState: { role: updatedUser.role, email: updatedUser.email },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: `User ${updatedUser.email} updated successfully.`,
      user: updatedUser,
    });
  } catch (error: any) {
    console.error("Failed to update admin user:", error);
    return NextResponse.json(
      { message: "Failed to update admin user" },
      { status: 500 }
    );
  }
}

// DELETE: Remove an admin user (SUPER_ADMIN only)
export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireSuperAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ message: "userId query parameter required" }, { status: 400 });
    }

    if (userId === auth.user.userId) {
      return NextResponse.json({ message: "Cannot delete your own super admin account" }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    await prisma.user.delete({ where: { id: userId } });

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "User",
      entityId: userId,
      beforeState: { email: targetUser.email, role: targetUser.role },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, message: `User ${targetUser.email} deleted.` });
  } catch (error: any) {
    console.error("Delete user error:", error);
    return NextResponse.json({ message: "Failed to delete user" }, { status: 500 });
  }
}
