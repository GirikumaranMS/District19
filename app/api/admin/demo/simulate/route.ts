import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { simulateRealtimeEvent } from "@/lib/demo/realtime-mock";

const simulateSchema = z.object({
  type: z.enum(["order", "custom_order", "abandoned_cart", "message"]).default("order"),
});

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { message: "Live simulation endpoint is disabled in production." },
      { status: 403 }
    );
  }

  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = simulateSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid simulation type" }, { status: 400 });
  }

  try {
    const result = await simulateRealtimeEvent(prisma, parsed.data.type);
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error("Simulation failed:", error);
    return NextResponse.json(
      { message: error?.message || "Failed to simulate live event" },
      { status: 500 }
    );
  }
}
