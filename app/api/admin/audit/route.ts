import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim();
    const action = (searchParams.get("action") || "ALL").toUpperCase();
    const entity = (searchParams.get("entity") || "ALL").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(10, parseInt(searchParams.get("limit") || "50", 10) || 50));

    const where: any = {};
    if (action !== "ALL") {
      where.action = action;
    }
    if (entity !== "ALL") {
      where.entity = entity;
    }
    if (search) {
      where.OR = [
        { actorEmail: { contains: search, mode: "insensitive" } },
        { entity: { contains: search, mode: "insensitive" } },
        { entityId: { contains: search, mode: "insensitive" } },
        { ipAddress: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          adminActor: { select: { id: true, name: true, email: true, role: true, deletedAt: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        logs,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[api/admin/audit] GET error:", error);
    return NextResponse.json(
      { message: "Failed to load audit logs." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
