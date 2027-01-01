import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

const createCouponSchema = z.object({
  code: z.string().trim().min(2, "Promo code is required").max(40),
  description: z.string().trim().max(300).optional().nullable(),
  discountType: z.enum(["PERCENTAGE", "FIXED", "FREE_SHIPPING"]).default("PERCENTAGE"),
  discountValue: z.coerce.number().finite().min(0),
  minOrderAmount: z.coerce.number().finite().min(0).optional().nullable().default(0),
  maxDiscountAmount: z.coerce.number().finite().positive().optional().nullable(),
  usageLimit: z.coerce.number().int().positive().optional().nullable().default(1000),
  perCustomerLimit: z.coerce.number().int().positive().optional().nullable().default(1),
  expiresAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ success: true, coupons });
  } catch (error) {
    console.error("Failed to fetch coupons:", error);
    return NextResponse.json({ message: "Failed to fetch coupons" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const parsed = createCouponSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid coupon payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const code = d.code.toUpperCase();
    if (d.discountType === "PERCENTAGE" && (d.discountValue <= 0 || d.discountValue > 100)) {
      return NextResponse.json({ message: "Percentage discount must be between 1 and 100." }, { status: 400 });
    }
    if (d.discountType === "FIXED" && d.discountValue <= 0) {
      return NextResponse.json({ message: "Fixed discount value must be positive." }, { status: 400 });
    }

    const existing = await prisma.coupon.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json({ message: `Coupon code '${code}' already exists.` }, { status: 409 });
    }

    const coupon = await prisma.coupon.create({
      data: {
        code,
        description: d.description || null,
        discountType: d.discountType,
        discountValue: d.discountType === "FREE_SHIPPING" ? 0 : d.discountValue,
        minOrderAmount: d.minOrderAmount ?? 0,
        maxDiscountAmount: d.maxDiscountAmount ?? null,
        usageLimit: d.usageLimit ?? 1000,
        perCustomerLimit: d.perCustomerLimit ?? 1,
        expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
        isActive: d.isActive,
      },
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "Coupon",
      entityId: coupon.id,
      afterState: coupon,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, coupon });
  } catch (error) {
    console.error("Failed to create coupon:", error);
    return NextResponse.json({ message: "Failed to create coupon" }, { status: 500 });
  }
}
