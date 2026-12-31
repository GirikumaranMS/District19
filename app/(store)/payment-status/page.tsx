import { redirect } from "next/navigation";
import { verifyAndFinalizeCashfreeOrder } from "@/lib/cashfree/verify-order";

export const dynamic = "force-dynamic";

export default async function PaymentStatusPage({
  searchParams,
}: {
  searchParams?: { order_id?: string };
}) {
  const orderId = (searchParams?.order_id || "").trim();
  if (!orderId) {
    redirect("/checkout?payment_status=failed");
  }

  const verification = await verifyAndFinalizeCashfreeOrder(orderId, "return");
  if (verification.paid) {
    redirect(`/order-confirmation/${encodeURIComponent(verification.orderNumber)}?paid=1`);
  }

  redirect(
    verification.cancelled ? "/checkout?payment_status=cancelled" : "/checkout?payment_status=failed"
  );
}
