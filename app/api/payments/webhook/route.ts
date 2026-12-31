import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(_req: Request) {
  return NextResponse.json(
    { message: "Legacy Razorpay webhook endpoint has been retired. Use /api/webhooks/stripe." },
    { status: 410 }
  );
}
