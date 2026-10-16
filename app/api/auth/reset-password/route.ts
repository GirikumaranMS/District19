import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";

const JWT_SECRET = process.env.NEXTAUTH_SECRET || "district19-streetwear-super-secret-jwt-key-2026";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { token, newPassword } = body;

    if (!token || !newPassword) {
      return NextResponse.json(
        { message: "Reset token and new password are required." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: "New password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    // Verify token
    let payload: any;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch (err: any) {
      return NextResponse.json(
        { message: "Reset link has expired or is invalid. Please request a new link." },
        { status: 400 }
      );
    }

    if (payload.type !== "password-reset" || !payload.userId) {
      return NextResponse.json(
        { message: "Invalid password reset token." },
        { status: 400 }
      );
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: payload.userId },
      data: { passwordHash: newHash },
    });

    return NextResponse.json({
      success: true,
      message: "Your password has been reset successfully. You can now log in.",
    });
  } catch (err: any) {
    console.error("Reset password error:", err);
    return NextResponse.json(
      { message: err.message || "Failed to reset password." },
      { status: 500 }
    );
  }
}
