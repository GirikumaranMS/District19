import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import {
  getDefaultShippingConfig,
  updateDefaultShippingConfig,
} from "@/lib/shipping/location-rates";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const updateDefaultsSchema = z.object({
  defaultShippingCharge: z.coerce.number().finite().min(0).max(50000),
  defaultFreeShippingMinOrder: z
    .union([z.coerce.number().finite().min(0).max(500000), z.null(), z.literal("")])
    .optional(),
  defaultServiceable: z.boolean(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const tab = (searchParams.get("tab") || "states").toLowerCase();
    const search = (searchParams.get("search") || "").trim();
    const stateId = (searchParams.get("stateId") || "").trim();
    const districtId = (searchParams.get("districtId") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "30", 10) || 30));
    const skip = (page - 1) * limit;

    const defaults = await getDefaultShippingConfig();

    const [statesDropdown, districtsDropdown] = await Promise.all([
      prisma.indiaState.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true, type: true, isActive: true },
      }),
      stateId
        ? prisma.indiaDistrict.findMany({
            where: { stateId },
            orderBy: { name: "asc" },
            select: { id: true, name: true, stateId: true, isActive: true },
          })
        : Promise.resolve([]),
    ]);

    let rows: any[] = [];
    let total = 0;

    if (tab === "states") {
      const where: any = search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { lgdCode: { contains: search, mode: "insensitive" } },
            ],
          }
        : {};
      [rows, total] = await Promise.all([
        prisma.indiaState.findMany({
          where,
          orderBy: { name: "asc" },
          take: limit,
          skip,
          include: { _count: { select: { districts: true, cities: true, primaryPincodes: true } } },
        }),
        prisma.indiaState.count({ where }),
      ]);
    } else if (tab === "districts") {
      const where: any = {
        ...(stateId ? { stateId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { lgdCode: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      };
      [rows, total] = await Promise.all([
        prisma.indiaDistrict.findMany({
          where,
          orderBy: [{ state: { name: "asc" } }, { name: "asc" }],
          take: limit,
          skip,
          include: {
            state: { select: { id: true, name: true } },
            _count: { select: { cities: true, primaryPincodes: true } },
          },
        }),
        prisma.indiaDistrict.count({ where }),
      ]);
    } else if (tab === "cities") {
      const where: any = {
        ...(stateId ? { stateId } : {}),
        ...(districtId ? { districtId } : {}),
        ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
      };
      [rows, total] = await Promise.all([
        prisma.indiaCity.findMany({
          where,
          orderBy: [{ isMajorCity: "desc" }, { name: "asc" }],
          take: limit,
          skip,
          include: {
            state: { select: { id: true, name: true } },
            district: { select: { id: true, name: true } },
          },
        }),
        prisma.indiaCity.count({ where }),
      ]);
    } else {
      const where: any = {
        ...(stateId ? { primaryStateId: stateId } : {}),
        ...(districtId ? { primaryDistrictId: districtId } : {}),
        ...(search
          ? {
              OR: [
                { code: { contains: search } },
                { primaryDistrict: { name: { contains: search, mode: "insensitive" } } },
                { primaryCity: { name: { contains: search, mode: "insensitive" } } },
              ],
            }
          : {}),
      };
      [rows, total] = await Promise.all([
        prisma.indiaPincode.findMany({
          where,
          orderBy: { code: "asc" },
          take: limit,
          skip,
          include: {
            primaryState: { select: { id: true, name: true } },
            primaryDistrict: { select: { id: true, name: true } },
            primaryCity: { select: { id: true, name: true } },
          },
        }),
        prisma.indiaPincode.count({ where }),
      ]);
    }

    return NextResponse.json(
      {
        success: true,
        defaults,
        tab,
        rows,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        statesDropdown,
        districtsDropdown,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[api/admin/shipping] GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load shipping configuration." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const parsed = updateDefaultsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.error.issues[0]?.message || "Invalid shipping defaults." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const freeMin =
    parsed.data.defaultFreeShippingMinOrder === "" ||
    parsed.data.defaultFreeShippingMinOrder === null ||
    parsed.data.defaultFreeShippingMinOrder === undefined
      ? null
      : Number(parsed.data.defaultFreeShippingMinOrder);

  const previous = await getDefaultShippingConfig();
  const next = await updateDefaultShippingConfig({
    defaultShippingCharge: parsed.data.defaultShippingCharge,
    defaultFreeShippingMinOrder: freeMin,
    defaultServiceable: parsed.data.defaultServiceable,
  });

  await createAuditLog({
    adminActorId: auth.user.adminUserId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "UPDATE",
    entity: "StoreSetting",
    beforeState: previous,
    afterState: next,
    userAgent: req.headers.get("user-agent") || undefined,
  }).catch(() => {});

  return NextResponse.json({ success: true, defaults: next }, { headers: NO_STORE_HEADERS });
}
