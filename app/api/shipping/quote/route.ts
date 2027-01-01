import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveLocationShippingQuote } from "@/lib/shipping/location-rates";

export const dynamic = "force-dynamic";

const quoteSchema = z.object({
  state: z.string().trim().optional().default(""),
  district: z.string().trim().optional().default(""),
  city: z.string().trim().optional().default(""),
  pincode: z.string().trim().min(1, "PIN code is required"),
  subtotal: z.coerce.number().nonnegative().default(0),
  shippingMethod: z.enum(["standard", "express"]).optional().default("standard"),
  couponFreeShipping: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          serviceable: false,
          message: parsed.error.issues[0]?.message || "Invalid shipping quote request.",
        },
        {
          status: 400,
          headers: { "Cache-Control": "no-store, no-cache, must-revalidate, private" },
        }
      );
    }

    const quote = await resolveLocationShippingQuote(parsed.data);
    return NextResponse.json(quote, {
      status: quote.ok ? 200 : quote.code === "LOCATION_UNSERVICEABLE" ? 422 : 400,
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate, private" },
    });
  } catch (err) {
    console.error("[api/shipping/quote] Error:", err);
    return NextResponse.json(
      { ok: false, serviceable: false, message: "Could not calculate shipping charge." },
      { status: 500 }
    );
  }
}
