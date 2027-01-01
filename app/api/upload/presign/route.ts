import { NextResponse } from "next/server";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { getActiveAdminSession } from "@/lib/auth/admin-auth";
import { buildR2ObjectKey, createR2PresignedUploadUrl, isR2Configured } from "@/lib/storage/r2";
import { r2PresignSchema } from "@/lib/validations/commerce";

export const dynamic = "force-dynamic";

/**
 * Generates short-lived Cloudflare R2 presigned PUT URLs for admin media and custom artwork uploads.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = r2PresignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid upload request" },
        { status: 400 }
      );
    }

    const { filename, contentType, folder } = parsed.data;
    if (folder !== "custom-artwork") {
      const adminAuth = await getActiveAdminSession(req);
      if (!adminAuth.user) {
        const storeUser = await getActiveSessionUser(req);
        return NextResponse.json(
          { message: storeUser ? "Forbidden: Admin or Manager access required." : "Authentication required" },
          { status: storeUser ? 403 : 401 }
        );
      }
    } else {
      const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
      const sessionUser = supabaseUser ?? (await getActiveSessionUser(req));
      if (!sessionUser) {
        return NextResponse.json({ message: "Authentication required" }, { status: 401 });
      }
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        {
          message:
            "Cloudflare R2 credentials are not configured. Use /api/upload for local development or configure R2_* env vars.",
        },
        { status: 503 }
      );
    }

    const key = buildR2ObjectKey(folder, filename);
    const signed = await createR2PresignedUploadUrl({
      key,
      contentType,
      expiresInSeconds: 300,
    });

    return NextResponse.json({
      success: true,
      uploadUrl: signed.uploadUrl,
      key: signed.key,
      publicUrl: signed.publicUrl,
    });
  } catch (error) {
    console.error("Failed to create R2 presigned upload URL:", error);
    return NextResponse.json({ message: "Failed to prepare upload URL." }, { status: 500 });
  }
}
