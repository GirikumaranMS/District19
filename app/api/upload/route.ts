import { NextResponse } from "next/server";
import { storageProvider } from "@/lib/storage/storage-provider";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { getActiveAdminSession } from "@/lib/auth/admin-auth";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp, getClientSessionId, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import crypto from "crypto";

export const dynamic = "force-dynamic";

/**
 * Inspects leading binary bytes to ensure the uploaded file is genuinely
 * a PNG, JPEG, or WebP. SVG is strictly disallowed as it is an XML document
 * capable of embedded script execution (XSS).
 */
function verifyImageMagicBytes(buffer: Buffer): "image/png" | "image/jpeg" | "image/webp" | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: RIFF (bytes 0-3: 52 49 46 46) and WEBP (bytes 8-11: 57 45 42 50)
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

/**
 * Inspect image pixel dimensions from binary buffer to reject decompression bomb attacks
 */
function getImageDimensions(buffer: Buffer, mimeType: string): { width: number; height: number } | null {
  try {
    if (mimeType === "image/png" && buffer.length >= 24) {
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      return { width, height };
    }
    if (mimeType === "image/jpeg") {
      let offset = 2;
      while (offset < buffer.length - 8) {
        if (buffer[offset] !== 0xff) {
          offset++;
          continue;
        }
        const marker = buffer[offset + 1];
        if (marker >= 0xc0 && marker <= 0xc3) {
          const height = buffer.readUInt16BE(offset + 5);
          const width = buffer.readUInt16BE(offset + 7);
          return { width, height };
        }
        const len = buffer.readUInt16BE(offset + 2);
        offset += len + 2;
      }
    }
    if (mimeType === "image/webp" && buffer.length >= 30) {
      if (buffer.toString("ascii", 12, 16) === "VP8X") {
        const width = 1 + buffer.readUIntLE(24, 3);
        const height = 1 + buffer.readUIntLE(27, 3);
        return { width, height };
      }
      if (buffer.toString("ascii", 12, 16) === "VP8 ") {
        const width = buffer.readUInt16LE(26) & 0x3fff;
        const height = buffer.readUInt16LE(28) & 0x3fff;
        return { width, height };
      }
      if (buffer.toString("ascii", 12, 16) === "VP8L" && buffer.length >= 25) {
        // VP8L lossless format: signature byte 0x2f at byte 20
        const b0 = buffer[21];
        const b1 = buffer[22];
        const b2 = buffer[23];
        const b3 = buffer[24];
        const width = 1 + (((b1 & 0x3f) << 8) | b0);
        const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
        return { width, height };
      }
    }
  } catch {
    // If dimension parsing fails, continue to size check
  }
  return null;
}

export async function POST(req: Request) {
  try {
    // 1. CSRF validation
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const sessionId = getClientSessionId(req);

    // 2. Resolve live active sessions (store customer session or isolated admin session)
    const activeAdmin = await getActiveAdminSession(req);
    const activeUser = await getActiveSessionUser(req);
    const userPayload = activeAdmin.user
      ? {
          userId: activeAdmin.user.adminUserId,
          email: activeAdmin.user.email,
          role: activeAdmin.user.role,
          isAdminActor: true,
        }
      : activeUser
        ? { userId: activeUser.id, email: activeUser.email, role: activeUser.role, isAdminActor: false }
        : null;

    // 3. Database-backed rate limiting (Per-Session / Per-User + Relaxed Network IP)
    if (userPayload) {
      const userLimit = await checkEndpointRateLimit(`upload:user:${userPayload.userId}`, 30, 10);
      if (!userLimit.allowed) {
        return NextResponse.json(
          {
            success: false,
            message: `User upload rate limit exceeded. Please wait ${Math.ceil(
              userLimit.retryAfterSeconds / 60
            )} minute(s).`,
          },
          { status: 429, headers: { "Retry-After": String(userLimit.retryAfterSeconds) } }
        );
      }
    } else {
      // Guest session limit: 5 uploads per 10m
      const sessionLimit = await checkEndpointRateLimit(`upload:guest:session:${sessionId}`, 5, 10);
      if (!sessionLimit.allowed) {
        return NextResponse.json(
          {
            success: false,
            message: `Guest session upload limit exceeded (5 per 10m). Please wait ${Math.ceil(
              sessionLimit.retryAfterSeconds / 60
            )} minute(s) or sign in for higher limits.`,
          },
          { status: 429, headers: { "Retry-After": String(sessionLimit.retryAfterSeconds) } }
        );
      }
    }

    // Relaxed Network/IP rate limit for Indian mobile CGNAT carriers: 60 uploads per 10m
    const ipLimit = await checkEndpointRateLimit(`upload:ip:${ip}`, 60, 10);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: `Network upload rate limit exceeded. Please wait ${Math.ceil(
            ipLimit.retryAfterSeconds / 60
          )} minute(s).`,
        },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    // 4. Parse multipart form data
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawFolder = (formData.get("folder") as string) || "custom-artwork";

    // Sanitize folder path: allow only alphanumeric and hyphens
    const folder = rawFolder.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 30) || "custom-artwork";

    if (folder !== "custom-artwork" && !activeAdmin.user) {
      return NextResponse.json(
        {
          success: false,
          message: activeUser
            ? "Forbidden: Only admins and managers can upload store media assets."
            : "Authentication required for admin media upload.",
        },
        { status: activeUser ? 403 : 401 }
      );
    }

    if (!file) {
      return NextResponse.json(
        { success: false, message: "No file was uploaded." },
        { status: 400 }
      );
    }

    // 5. Enforce strict size limits per route
    // Artwork uploads up to 10MB; other general media up to 5MB
    const maxSizeBytes = folder === "custom-artwork" ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      return NextResponse.json(
        {
          success: false,
          message: `File exceeds maximum allowed size of ${maxSizeBytes / (1024 * 1024)}MB.`,
        },
        { status: 400 }
      );
    }

    // Read bytes
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 6. Magic Bytes Verification: Reject SVGs, HTML, PHP, and executable payloads
    const verifiedMime = verifyImageMagicBytes(buffer);
    if (!verifiedMime) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid image file format or corrupted signature. Only PNG, JPEG, and WebP raster images are permitted. SVG and vector formats are disallowed for security.",
        },
        { status: 400 }
      );
    }

    // 7. Enforce maximum pixel dimensions (8000x8000 px) to prevent decompression bombs
    const dimensions = getImageDimensions(buffer, verifiedMime);
    if (dimensions && (dimensions.width > 8000 || dimensions.height > 8000)) {
      return NextResponse.json(
        {
          success: false,
          message: `Image dimensions (${dimensions.width}×${dimensions.height}px) exceed maximum allowed resolution of 8000×8000px.`,
        },
        { status: 400 }
      );
    }

    // 8. Generate random UUID server filename to prevent path traversal or metadata leakage
    const extension = verifiedMime === "image/png" ? ".png" : verifiedMime === "image/jpeg" ? ".jpg" : ".webp";
    const secureServerFilename = `${crypto.randomUUID()}${extension}`;

    // 9. Upload via StorageProvider
    const result = await storageProvider.uploadFile(buffer, secureServerFilename, verifiedMime, folder);

    if (folder !== "custom-artwork") {
      await prisma.mediaItem
        .create({
          data: {
            name: file.name ? file.name.slice(0, 120) : secureServerFilename,
            originalFilename: file.name ? file.name.slice(0, 200) : secureServerFilename,
            url: result.url,
            fileType: verifiedMime,
            fileSize: result.size,
            width: dimensions?.width || null,
            height: dimensions?.height || null,
            category: ["products", "hero", "banners", "collections", "custom"].includes(folder)
              ? folder
              : "products",
            folder,
          },
        })
        .catch(() => {});
    }

    // 10. Audit Log record
    await createAuditLog({
      actorId: userPayload && !userPayload.isAdminActor ? userPayload.userId : "guest",
      adminActorId: userPayload?.isAdminActor ? userPayload.userId : undefined,
      actorRole: userPayload?.role || "GUEST",
      actorEmail: userPayload?.email || `guest@${ip}`,
      action: "CREATE",
      entity: "Upload",
      entityId: secureServerFilename,
      ipAddress: ip,
      afterState: {
        filename: secureServerFilename,
        folder,
        mimeType: verifiedMime,
        sizeBytes: buffer.length,
        dimensions: dimensions ? `${dimensions.width}x${dimensions.height}` : "unparsed",
        storageProvider: result.provider,
        sessionId,
      },
    });

    return NextResponse.json({
      success: true,
      url: result.url,
      filename: secureServerFilename,
      size: result.size,
      mimeType: result.mimeType,
    });
  } catch (error: any) {
    console.error("File upload error:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Internal server error processing file upload." },
      { status: 500 }
    );
  }
}
