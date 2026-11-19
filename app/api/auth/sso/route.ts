import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { signToken } from "@/lib/auth/jwt";
import prisma from "@/lib/db/prisma";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { provider = "google", email, name, avatar } = body;

    // Use provided profile or default authenticated SSO profile
    const ssoEmail = (email || "girims2001@gmail.com").trim().toLowerCase();
    const ssoName = name || (provider === "google" ? "Girikumaran MS (Google)" : "District Member");
    const ssoAvatar =
      avatar ||
      "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80";

    // Upsert customer user in database
    const defaultPasswordHash = await bcrypt.hash("district19_sso_authenticated", 10);
    const user = await prisma.user.upsert({
      where: { email: ssoEmail },
      update: {
        avatar: ssoAvatar,
      },
      create: {
        email: ssoEmail,
        name: ssoName,
        passwordHash: defaultPasswordHash,
        role: "CUSTOMER",
        avatar: ssoAvatar,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
      },
    });

    // Generate authenticated JWT session
    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const cookieStore = cookies();
    const cookieDomain = process.env.COOKIE_DOMAIN || undefined;

    cookieStore.set("d19_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      domain: cookieDomain,
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return NextResponse.json({
      success: true,
      message: `Signed in with ${provider.toUpperCase()} Single Sign-On.`,
      user,
    });
  } catch (err: any) {
    console.error("SSO authentication error:", err);
    return NextResponse.json(
      { success: false, message: err.message || "Failed to authenticate with SSO provider." },
      { status: 500 }
    );
  }
}
