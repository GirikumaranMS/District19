import { NextResponse } from "next/server";
import { validateCsrf } from "@/lib/security/csrf";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { mergeItemsIntoUserCart } from "@/lib/db/cart-wishlist-serialize";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const user = await getActiveSessionUser(req);
    if (!user) {
      return NextResponse.json({ message: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const guestItems = Array.isArray(body?.items) ? body.items : [];

    const items = await mergeItemsIntoUserCart(user.id, guestItems, true);
    return NextResponse.json({ merged: true, items });
  } catch (err) {
    console.error("Cart merge failed:", err);
    return NextResponse.json({ merged: false, message: "Failed to merge cart" }, { status: 500 });
  }
}
