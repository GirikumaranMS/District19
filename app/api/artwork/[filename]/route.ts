import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { isStaffOrAbove } from "@/lib/auth/jwt";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { getClientSessionId } from "@/lib/auth/rate-limiter";
import prisma from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

/**
 * Secure handler for customer artwork files.
 * Ensures:
 * 1. Directory listing is prohibited (returns 404/403).
 * 2. Only authenticated admin staff OR the owner of the uploaded file can retrieve it.
 * 3. Prevents path traversal vulnerabilities.
 */
export async function GET(
  req: Request,
  { params }: { params: { filename: string } }
) {
  try {
    const { filename } = params;

    // 1. Strict filename validation (prevent path traversal or invalid characters)
    if (!filename || !/^[0-9a-zA-Z_-]+\.(png|jpe?g|webp)$/i.test(filename)) {
      return NextResponse.json(
        { success: false, message: "Invalid or malformed filename requested." },
        { status: 400 }
      );
    }

    // 2. Resolve live active session user (checks DB active status, tokenVersion, Session revocation)
    const activeUser = await getActiveSessionUser(req);
    const userPayload = activeUser ? { userId: activeUser.id, role: activeUser.role } : null;
    const clientSessionId = getClientSessionId(req);

    // 3. Authorization Check
    let isAuthorized = false;

    // Admin staff, managers, and superadmins always have read access to inspect customer artwork
    if (userPayload && isStaffOrAbove(userPayload.role)) {
      isAuthorized = true;
    }

    // Check ownership via AuditLog record created during file upload
    if (!isAuthorized) {
      const auditRecord = await prisma.auditLog.findFirst({
        where: {
          entity: "Upload",
          entityId: filename,
        },
      });

      if (auditRecord) {
        // Match user ID
        if (userPayload && auditRecord.actorId === userPayload.userId) {
          isAuthorized = true;
        }
        // Match session ID from afterState metadata
        if (!isAuthorized && auditRecord.afterState) {
          try {
            const state = JSON.parse(auditRecord.afterState);
            if (state.sessionId && state.sessionId === clientSessionId) {
              isAuthorized = true;
            }
          } catch {
            // ignore json parse error
          }
        }
      }
    }

    // Check ownership via OrderItem if already submitted as an order
    if (!isAuthorized) {
      const orderItem = await prisma.orderItem.findFirst({
        where: {
          customArtworkUrl: { contains: filename },
        },
        include: {
          order: true,
        },
      });

      if (orderItem && orderItem.order) {
        if (userPayload && orderItem.order.userId === userPayload.userId) {
          isAuthorized = true;
        }
      }
    }

    // If unauthorized, return 403 Forbidden (Privacy protection for customer artwork)
    if (!isAuthorized) {
      return NextResponse.json(
        {
          success: false,
          message: "Access forbidden. Customer artwork is private and accessible only to the uploader or administrators.",
        },
        { status: 403 }
      );
    }

    // 4. Locate file on disk (private storage first, legacy public fallback)
    const privateDir = path.join(process.cwd(), "storage", "uploads", "custom-artwork");
    const legacyDir = path.join(process.cwd(), "public", "uploads", "custom-artwork");

    let filePath = path.join(privateDir, filename);
    if (!fs.existsSync(filePath)) {
      filePath = path.join(legacyDir, filename);
    }

    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { success: false, message: "Requested artwork file was not found." },
        { status: 404 }
      );
    }

    // 5. Read and stream file with appropriate MIME type
    const fileBuffer = fs.readFileSync(filePath);
    const ext = path.extname(filename).toLowerCase();
    const mimeType =
      ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(fileBuffer.length),
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: any) {
    console.error("Artwork retrieval error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error retrieving artwork." },
      { status: 500 }
    );
  }
}
