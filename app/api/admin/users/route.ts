import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

/**
 * Legacy /api/admin/users read endpoint migrated to AdminUser + requireAdminOnly.
 * Full team CRUD, invites, disabling, soft-delete, and password resets live at /api/admin/team.
 */
export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const users = await prisma.adminUser.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      isActive: true,
      phone: true,
      twoFactorEnabled: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ success: true, users });
}

export async function POST() {
  return NextResponse.json(
    { message: "Team creation has moved to /api/admin/team." },
    { status: 410 }
  );
}

export async function PUT() {
  return NextResponse.json(
    { message: "Team updates have moved to /api/admin/team/[id]." },
    { status: 410 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    { message: "Team deletion has moved to /api/admin/team/[id]." },
    { status: 410 }
  );
}
