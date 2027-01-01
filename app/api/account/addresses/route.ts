import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";

const addressSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().min(7, "Phone number is required").max(20),
  addressLine1: z.string().trim().min(3, "Address line 1 is required").max(200),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  district: z.string().trim().max(100).optional().nullable(),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().min(2, "State is required").max(100),
  postalCode: z.string().trim().min(4, "Postal code is required").max(12),
  country: z.string().trim().min(2).max(80).default("India"),
  type: z.enum(["Home", "Work", "Other"]).default("Home"),
  isDefault: z.boolean().default(false),
});

export async function GET(req: Request) {
  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const addresses = await prisma.address.findMany({
      where: { userId: auth.user.userId },
      orderBy: { isDefault: "desc" },
    });
    return NextResponse.json({ success: true, addresses });
  } catch (error) {
    console.error("Failed to fetch addresses:", error);
    return NextResponse.json({ message: "Failed to fetch addresses" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const parsed = addressSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "All required address fields must be provided." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const address = await prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.address.updateMany({
          where: { userId: auth.user.userId },
          data: { isDefault: false },
        });
      }
      return tx.address.create({
        data: {
          userId: auth.user.userId,
          fullName: data.fullName,
          phone: data.phone,
          addressLine1: data.addressLine1,
          addressLine2: data.addressLine2 || null,
          district: data.district || null,
          city: data.city,
          state: data.state,
          postalCode: data.postalCode,
          country: data.country,
          type: data.type,
          isDefault: data.isDefault,
        },
      });
    });

    return NextResponse.json({ success: true, address });
  } catch (error) {
    console.error("Failed to create address:", error);
    return NextResponse.json({ message: "Failed to create address" }, { status: 500 });
  }
}
