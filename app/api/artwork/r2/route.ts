import { NextResponse } from "next/server";
import { createR2PresignedReadUrl, isR2Configured } from "@/lib/storage/r2";

export const dynamic = "force-dynamic";

const SAFE_KEY_REGEX =
  /^(custom-artwork|products|banners|hero|collections)\/[a-zA-Z0-9._/-]+\.(png|jpe?g|webp)$/i;

/**
 * Fallback R2 object reader when R2_PUBLIC_URL is not configured yet.
 * Redirects safely to a short-lived presigned GET URL.
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const key = (searchParams.get("key") || "").replace(/^\/+/, "");

    if (!key || key.includes("..") || !SAFE_KEY_REGEX.test(key)) {
      return NextResponse.json({ message: "Invalid asset key." }, { status: 400 });
    }

    if (!isR2Configured()) {
      return NextResponse.json({ message: "R2 storage is not configured." }, { status: 503 });
    }

    const signedUrl = await createR2PresignedReadUrl(key, 3600);
    return NextResponse.redirect(signedUrl, {
      status: 302,
      headers: {
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("[artwork/r2] Failed to generate signed read URL:", err);
    return NextResponse.json({ message: "Failed to load asset." }, { status: 500 });
  }
}
