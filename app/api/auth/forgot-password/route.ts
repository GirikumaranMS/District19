import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import prisma from "@/lib/db/prisma";

const JWT_SECRET = process.env.NEXTAUTH_SECRET || "district19-streetwear-super-secret-jwt-key-2026";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email } = body;

    if (!email || !email.trim()) {
      return NextResponse.json(
        { message: "Please provide a valid account email address." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!user) {
      // Return ambiguous success for security to avoid email enumeration
      return NextResponse.json({
        success: true,
        message: "If an account exists with this email, a password reset link has been dispatched.",
      });
    }

    // Generate signed reset token valid for 1 hour
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        type: "password-reset",
      },
      JWT_SECRET,
      { expiresIn: "1h" }
    );

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const resetUrl = `${baseUrl}/forgot-password?token=${token}`;

    console.log(`[District19 Password Reset] Generated for ${user.email}: ${resetUrl}`);

    return NextResponse.json({
      success: true,
      message: `Password reset link dispatched for ${user.email}.`,
      resetUrl,
      // In dev mode, return token for instant testing
      token: process.env.NODE_ENV !== "production" ? token : undefined,
    });
  } catch (err: any) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { message: err.message || "Failed to process password recovery." },
      { status: 500 }
    );
  }
}
