import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";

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
    return NextResponse.json({ message: "Failed to fetch addresses" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const { fullName, phone, addressLine1, addressLine2, city, state, postalCode, country = "India", type = "Home", isDefault = false } = body;

    if (!fullName || !phone || !addressLine1 || !city || !state || !postalCode) {
      return NextResponse.json({ message: "All required address fields must be provided." }, { status: 400 });
    }

    if (isDefault) {
      await prisma.address.updateMany({
        where: { userId: auth.user.userId },
        data: { isDefault: false },
      });
    }

    const address = await prisma.address.create({
      data: {
        userId: auth.user.userId,
        fullName,
        phone,
        addressLine1,
        addressLine2: addressLine2 || null,
        city,
        state,
        postalCode,
        country,
        type,
        isDefault,
      },
    });

    return NextResponse.json({ success: true, address });
  } catch (error) {
    return NextResponse.json({ message: "Failed to create address" }, { status: 500 });
  }
}
