import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth/jwt";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;
    const { productId, rating, title, comment, userName } = await req.json();

    if (!productId || !rating || !comment || !userName) {
      return NextResponse.json({ message: "Product, rating, name, and comment are required" }, { status: 400 });
    }

    const cookieStore = cookies();
    const token = cookieStore.get("d19_token")?.value;
    const payload = token ? verifyToken(token) : null;

    const review = await prisma.review.create({
      data: {
        productId,
        userId: payload?.userId || null,
        userName: userName.trim(),
        userEmail: payload?.email || null,
        rating: Math.min(5, Math.max(1, parseInt(rating))),
        title: title?.trim() || null,
        comment: comment.trim(),
        isVerifiedPurchase: true,
        isApproved: true, // Auto-approve for demo
      },
    });

    return NextResponse.json({ success: true, review });
  } catch (error: any) {
    console.error("Failed to post review:", error);
    return NextResponse.json({ message: "Failed to submit review" }, { status: 500 });
  }
}
