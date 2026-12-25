import crypto from "crypto";
import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getClientIp, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { getCustomerAccessPolicy } from "@/lib/db/policy-service";
import { normalizePhoneDigits } from "@/lib/auth/claim-guest-orders";
import { getAuthCookieOptions } from "@/lib/auth/jwt";
import { hashOtpValue, OTP_SECRET } from "@/lib/auth/guest-otp";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const policy = await getCustomerAccessPolicy();
    if (!policy.GUEST_CHECKOUT) {
      return NextResponse.json(
        { message: "Guest OTP checkout is currently disabled." },
        { status: 403 }
      );
    }

    const ip = getClientIp(req);
    const body = await req.json();
    const action = body?.action === "verify" ? "verify" : "send";
    const digits = normalizePhoneDigits(body?.phone);

    if (digits.length !== 10 || !/^[6-9][0-9]{9}$/.test(digits)) {
      return NextResponse.json(
        { message: "Please enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    const phoneHash = hashOtpValue(`phone:${digits}`);

    if (action === "send") {
      const rateLimit = await checkEndpointRateLimit(`otp-send:${ip}:${phoneHash.slice(0, 12)}`, 5, 10);
      if (!rateLimit.allowed) {
        return NextResponse.json(
          { message: `Too many OTP requests. Please wait ${Math.ceil(rateLimit.retryAfterSeconds / 60)} min.` },
          { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
        );
      }

      const code = String(crypto.randomInt(100000, 999999));
      const codeHash = hashOtpValue(`otp:${phoneHash}:${code}`);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      await prisma.otpChallenge.create({
        data: {
          phoneHash,
          codeHash,
          purpose: "guest_checkout",
          expiresAt,
        },
      });

      const isProd = process.env.NODE_ENV === "production";
      return NextResponse.json({
        success: true,
        message: "OTP sent to your mobile number.",
        expiresInSeconds: 300,
        ...(!isProd && process.env.ALLOW_DEV_OTP_ECHO !== "false" ? { devOtp: code } : {}),
      });
    }

    const verifyLimit = await checkEndpointRateLimit(`otp-verify:${ip}:${phoneHash.slice(0, 12)}`, 8, 10);
    if (!verifyLimit.allowed) {
      return NextResponse.json(
        { message: "Too many invalid OTP attempts. Please request a new code." },
        { status: 429 }
      );
    }

    const code = String(body?.code || "").trim();
    if (!/^[0-9]{6}$/.test(code)) {
      return NextResponse.json({ message: "Enter the 6-digit OTP code." }, { status: 400 });
    }

    const challenge = await prisma.otpChallenge.findFirst({
      where: {
        phoneHash,
        purpose: "guest_checkout",
        verifiedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!challenge || challenge.attempts >= 5) {
      return NextResponse.json(
        { message: "OTP has expired or exceeded maximum attempts. Request a new code." },
        { status: 400 }
      );
    }

    const expectedHash = hashOtpValue(`otp:${phoneHash}:${code}`);
    if (challenge.codeHash !== expectedHash) {
      await prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json({ message: "Invalid OTP code. Please try again." }, { status: 400 });
    }

    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { verifiedAt: new Date() },
    });

    const verifiedToken = jwt.sign(
      { phoneHash, purpose: "guest_checkout" },
      OTP_SECRET,
      { expiresIn: "30m" }
    );

    const response = NextResponse.json({
      success: true,
      verified: true,
      message: "Phone number verified for guest checkout.",
    });

    response.cookies.set("d19_guest_otp", verifiedToken, getAuthCookieOptions(30 * 60));
    return response;
  } catch (err) {
    console.error("OTP endpoint error:", err);
    return NextResponse.json({ message: "OTP service unavailable" }, { status: 500 });
  }
}
