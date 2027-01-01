import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { invalidateShippingLocationCaches } from "@/lib/cache/redis";
import {
  isValidIndianPincodeFormat,
  normalizeCitySlug,
  normalizeGeoSlug,
} from "@/lib/shipping/location-rates";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const nullableNum = z
  .union([z.coerce.number().finite().min(0).max(500000), z.null(), z.literal("")])
  .optional()
  .transform((v) => (v === "" || v === undefined ? undefined : v));

const nullableBool = z
  .union([z.boolean(), z.null()])
  .optional();

const createLocationSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("state"),
    name: z.string().trim().min(2).max(100),
    stateType: z.enum(["STATE", "UNION_TERRITORY"]).default("STATE"),
    lgdCode: z.string().trim().max(10).optional().nullable(),
    isActive: z.boolean().default(true),
    serviceable: nullableBool,
    shippingCharge: nullableNum,
    freeShippingMinOrder: nullableNum,
  }),
  z.object({
    type: z.literal("district"),
    stateId: z.string().min(1),
    name: z.string().trim().min(2).max(100),
    lgdCode: z.string().trim().max(10).optional().nullable(),
    isActive: z.boolean().default(true),
    serviceable: nullableBool,
    shippingCharge: nullableNum,
    freeShippingMinOrder: nullableNum,
  }),
  z.object({
    type: z.literal("city"),
    stateId: z.string().min(1),
    districtId: z.string().min(1),
    name: z.string().trim().min(2).max(100),
    isMajorCity: z.boolean().default(false),
    isActive: z.boolean().default(true),
  }),
  z.object({
    type: z.literal("pincode"),
    code: z
      .string()
      .trim()
      .refine((v) => isValidIndianPincodeFormat(v), "Invalid 6-digit Indian PIN code."),
    stateId: z.string().min(1),
    districtId: z.string().min(1),
    cityId: z.string().optional().nullable(),
    isActive: z.boolean().default(true),
    serviceable: nullableBool,
    shippingCharge: nullableNum,
    freeShippingMinOrder: nullableNum,
  }),
]);

const updateLocationSchema = z.object({
  type: z.enum(["state", "district", "city", "pincode"]),
  id: z.string().min(1),
  name: z.string().trim().min(2).max(100).optional(),
  isActive: z.boolean().optional(),
  isMajorCity: z.boolean().optional(),
  serviceable: nullableBool,
  shippingCharge: nullableNum,
  freeShippingMinOrder: nullableNum,
});

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const parsed = createLocationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.error.issues[0]?.message || "Invalid location payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const d = parsed.data;
    let created: any;

    if (d.type === "state") {
      created = await prisma.indiaState.create({
        data: {
          name: d.name,
          slug: normalizeGeoSlug(d.name),
          type: d.stateType,
          lgdCode: d.lgdCode || null,
          isActive: d.isActive,
          serviceable: d.serviceable ?? null,
          shippingCharge: d.shippingCharge ?? null,
          freeShippingMinOrder: d.freeShippingMinOrder ?? null,
        },
      });
    } else if (d.type === "district") {
      created = await prisma.indiaDistrict.create({
        data: {
          stateId: d.stateId,
          name: d.name,
          slug: normalizeCitySlug(d.name),
          lgdCode: d.lgdCode || null,
          isActive: d.isActive,
          serviceable: d.serviceable ?? null,
          shippingCharge: d.shippingCharge ?? null,
          freeShippingMinOrder: d.freeShippingMinOrder ?? null,
        },
      });
    } else if (d.type === "city") {
      created = await prisma.indiaCity.create({
        data: {
          stateId: d.stateId,
          districtId: d.districtId,
          name: d.name,
          slug: normalizeCitySlug(d.name),
          isMajorCity: d.isMajorCity,
          isActive: d.isActive,
        },
      });
    } else {
      created = await prisma.$transaction(async (tx) => {
        const pin = await tx.indiaPincode.upsert({
          where: { code: d.code },
          create: {
            code: d.code,
            primaryStateId: d.stateId,
            primaryDistrictId: d.districtId,
            primaryCityId: d.cityId || null,
            isActive: d.isActive,
            serviceable: d.serviceable ?? null,
            shippingCharge: d.shippingCharge ?? null,
            freeShippingMinOrder: d.freeShippingMinOrder ?? null,
          },
          update: {
            primaryStateId: d.stateId,
            primaryDistrictId: d.districtId,
            ...(d.cityId ? { primaryCityId: d.cityId } : {}),
            isActive: d.isActive,
            serviceable: d.serviceable ?? null,
            shippingCharge: d.shippingCharge ?? null,
            freeShippingMinOrder: d.freeShippingMinOrder ?? null,
          },
        });
        if (d.cityId) {
          await tx.indiaPincodeLocality.upsert({
            where: {
              pincodeId_districtId_cityId: {
                pincodeId: pin.id,
                districtId: d.districtId,
                cityId: d.cityId,
              },
            },
            create: {
              pincodeId: pin.id,
              stateId: d.stateId,
              districtId: d.districtId,
              cityId: d.cityId,
            },
            update: { stateId: d.stateId },
          });
        }
        return pin;
      });
    }

    await invalidateShippingLocationCaches(d.type === "pincode" ? d.code : undefined);

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "StoreSetting",
      entityId: created?.id,
      afterState: { locationType: d.type, location: created },
      userAgent: req.headers.get("user-agent") || undefined,
    }).catch(() => {});

    return NextResponse.json(
      { success: true, location: created },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json(
        { success: false, message: "A location with that name or code already exists." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    console.error("[api/admin/shipping/locations] POST error:", err);
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to save location." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const parsed = updateLocationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const d = parsed.data;
  try {
    let updated: any;
    if (d.type === "state") {
      updated = await prisma.indiaState.update({
        where: { id: d.id },
        data: {
          ...(d.name !== undefined ? { name: d.name, slug: normalizeGeoSlug(d.name) } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.serviceable !== undefined ? { serviceable: d.serviceable } : {}),
          ...(d.shippingCharge !== undefined ? { shippingCharge: d.shippingCharge } : {}),
          ...(d.freeShippingMinOrder !== undefined
            ? { freeShippingMinOrder: d.freeShippingMinOrder }
            : {}),
        },
      });
    } else if (d.type === "district") {
      updated = await prisma.indiaDistrict.update({
        where: { id: d.id },
        data: {
          ...(d.name !== undefined ? { name: d.name, slug: normalizeCitySlug(d.name) } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.serviceable !== undefined ? { serviceable: d.serviceable } : {}),
          ...(d.shippingCharge !== undefined ? { shippingCharge: d.shippingCharge } : {}),
          ...(d.freeShippingMinOrder !== undefined
            ? { freeShippingMinOrder: d.freeShippingMinOrder }
            : {}),
        },
      });
    } else if (d.type === "city") {
      updated = await prisma.indiaCity.update({
        where: { id: d.id },
        data: {
          ...(d.name !== undefined ? { name: d.name, slug: normalizeCitySlug(d.name) } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.isMajorCity !== undefined ? { isMajorCity: d.isMajorCity } : {}),
        },
      });
    } else {
      updated = await prisma.indiaPincode.update({
        where: { id: d.id },
        data: {
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.serviceable !== undefined ? { serviceable: d.serviceable } : {}),
          ...(d.shippingCharge !== undefined ? { shippingCharge: d.shippingCharge } : {}),
          ...(d.freeShippingMinOrder !== undefined
            ? { freeShippingMinOrder: d.freeShippingMinOrder }
            : {}),
        },
      });
    }

    await invalidateShippingLocationCaches(d.type === "pincode" ? updated.code : undefined);

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "StoreSetting",
      entityId: d.id,
      afterState: { locationType: d.type, location: updated },
      userAgent: req.headers.get("user-agent") || undefined,
    }).catch(() => {});

    return NextResponse.json({ success: true, location: updated }, { headers: NO_STORE_HEADERS });
  } catch (err: any) {
    console.error("[api/admin/shipping/locations] PATCH error:", err);
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to update location." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
