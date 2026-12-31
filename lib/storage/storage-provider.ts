import fs from "fs";
import path from "path";
import crypto from "crypto";
import { buildR2ObjectKey, isR2Configured, uploadBufferToR2 } from "./r2";

export interface UploadResult {
  url: string;
  key?: string;
  filename: string;
  size: number;
  mimeType: string;
  provider: "r2" | "local";
}

export class StorageProvider {
  private provider: "r2" | "local";

  constructor() {
    const configuredProvider = (process.env.STORAGE_PROVIDER || "r2").toLowerCase();
    if (configuredProvider === "r2" && isR2Configured()) {
      this.provider = "r2";
    } else {
      this.provider = "local";
    }
  }

  getProviderName(): string {
    return this.provider;
  }

  async uploadFile(
    fileBuffer: Buffer,
    originalFilename: string,
    mimeType: string,
    subfolder = "custom-artwork"
  ): Promise<UploadResult> {
    const ext = path.extname(originalFilename).toLowerCase() || ".png";
    const baseName = path
      .basename(originalFilename, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40);
    const targetFilename = `${baseName}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}${ext}`;

    if (this.provider === "r2" || isR2Configured()) {
      const key = buildR2ObjectKey(subfolder, originalFilename);
      const uploaded = await uploadBufferToR2({
        key,
        body: fileBuffer,
        contentType: mimeType,
      });
      return {
        url: uploaded.publicUrl,
        key: uploaded.key,
        filename: targetFilename,
        size: fileBuffer.length,
        mimeType,
        provider: "r2",
      };
    }

    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME) are required in production."
      );
    }

    const isPrivate = subfolder === "custom-artwork";
    const uploadsDir = isPrivate
      ? path.join(process.cwd(), "storage", "uploads", subfolder)
      : path.join(process.cwd(), "public", "uploads", subfolder);

    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    fs.writeFileSync(path.join(uploadsDir, targetFilename), fileBuffer);
    const publicUrl = isPrivate
      ? `/api/artwork/${targetFilename}`
      : `/uploads/${subfolder}/${targetFilename}`;

    return {
      url: publicUrl,
      filename: targetFilename,
      size: fileBuffer.length,
      mimeType,
      provider: "local",
    };
  }
}

export const storageProvider = new StorageProvider();
