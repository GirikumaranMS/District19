import { NextResponse } from "next/server";
import { storageProvider } from "@/lib/storage/storage-provider";
import { validateCsrf } from "@/lib/security/csrf";

export const maxDuration = 30; // 30 seconds max duration

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string) || "custom-artwork";

    if (!file) {
      return NextResponse.json(
        { success: false, message: "No file was uploaded." },
        { status: 400 }
      );
    }

    // Limit maximum file size to 15MB
    const MAX_SIZE_BYTES = 15 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, message: "File exceeds 15MB maximum size limit." },
        { status: 400 }
      );
    }

    // Allowed image formats: PNG, JPG, JPEG, WEBP, SVG
    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
      "image/svg+xml",
    ];

    if (!allowedTypes.includes(file.type.toLowerCase())) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid file format. Please upload high-resolution PNG, JPG, WEBP, or SVG.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await storageProvider.uploadFile(
      buffer,
      file.name,
      file.type,
      folder
    );

    return NextResponse.json({
      success: true,
      url: result.url,
      filename: result.filename,
      size: result.size,
      mimeType: result.mimeType,
      provider: result.provider,
    });
  } catch (err: any) {
    console.error("File upload error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err.message || "Failed to process artwork upload.",
      },
      { status: 500 }
    );
  }
}
