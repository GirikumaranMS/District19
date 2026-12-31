import { NextResponse } from "next/server";
import { getRequestOrigin } from "@/lib/cashfree/client";
import { verifyAndFinalizeCashfreeOrder } from "@/lib/cashfree/verify-order";

export const dynamic = "force-dynamic";

function redirectSeeOther(origin: string, path: string) {
  return NextResponse.redirect(new URL(path, origin), { status: 303 });
}

export async function GET(req: Request) {
  const origin = getRequestOrigin(req);
  const { searchParams } = new URL(req.url);
  const orderId = (searchParams.get("order_id") || "").trim();

  if (!orderId) {
    return redirectSeeOther(origin, "/checkout?payment_status=failed");
  }

  const verification = await verifyAndFinalizeCashfreeOrder(orderId, "return");
  if (verification.paid) {
    return redirectSeeOther(
      origin,
      `/order-confirmation/${encodeURIComponent(verification.orderNumber)}?paid=1`
    );
  }

  return redirectSeeOther(
    origin,
    verification.cancelled ? "/checkout?payment_status=cancelled" : "/checkout?payment_status=failed"
  );
}
