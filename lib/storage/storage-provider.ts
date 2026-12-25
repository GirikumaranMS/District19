import fs from "fs";
import path from "path";
import crypto from "crypto";

export interface UploadResult {
  url: string;
  filename: string;
  size: number;
  mimeType: string;
  provider: "local" | "cloudinary" | "s3";
}

export class StorageProvider {
  private provider: "local" | "cloudinary" | "s3";

  constructor() {
    const configuredProvider = (process.env.STORAGE_PROVIDER || "local").toLowerCase();
    if (configuredProvider === "cloudinary" && process.env.CLOUDINARY_CLOUD_NAME) {
      this.provider = "cloudinary";
    } else if (configuredProvider === "s3" && process.env.AWS_S3_BUCKET) {
      this.provider = "s3";
    } else {
      this.provider = "local";
    }
  }

  getProviderName(): string {
    return this.provider;
  }

  /**
   * Upload buffer to configured storage provider
   */
  async uploadFile(
    fileBuffer: Buffer,
    originalFilename: string,
    mimeType: string,
    subfolder = "custom-artwork"
  ): Promise<UploadResult> {
    // 1. Sanitize filename & generate unique hash
    const ext = path.extname(originalFilename).toLowerCase() || ".png";
    let targetFilename: string;
    if (/^[0-9a-f-]{36}\.[a-z0-9]+$/i.test(originalFilename)) {
      targetFilename = originalFilename.toLowerCase();
    } else {
      const baseName = path
        .basename(originalFilename, ext)
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 40);
      const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
      targetFilename = `${baseName}_${uniqueSuffix}${ext}`;
    }

    if (this.provider === "s3") {
      throw new Error(
        "STORAGE_PROVIDER=s3 requires S3 SDK credentials & bucket adapter. Set STORAGE_PROVIDER=local or cloudinary."
      );
    }

    // Cloudinary Storage Adapter
    if (this.provider === "cloudinary") {
      try {
        const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
        const apiKey = process.env.CLOUDINARY_API_KEY;
        const apiSecret = process.env.CLOUDINARY_API_SECRET;
        const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET;

        if (!cloudName) throw new Error("Cloudinary cloud name is not configured");

        const timestamp = Math.round(new Date().getTime() / 1000);
        const folder = `district19/${subfolder}`;

        // Construct Cloudinary REST upload
        const formData = new FormData();
        const blob = new Blob([new Uint8Array(fileBuffer)], { type: mimeType });
        formData.append("file", blob, targetFilename);
        formData.append("folder", folder);
        formData.append("timestamp", timestamp.toString());

        if (uploadPreset) {
          formData.append("upload_preset", uploadPreset);
        } else if (apiKey && apiSecret) {
          // Compute Cloudinary HMAC SHA1 signature
          const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
          const signature = crypto.createHash("sha1").update(signaturePayload).digest("hex");
          formData.append("api_key", apiKey);
          formData.append("signature", signature);
        }

        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: "POST",
          body: formData,
        });

        const data = await res.json();
        if (data.secure_url) {
          return {
            url: data.secure_url,
            filename: targetFilename,
            size: fileBuffer.length,
            mimeType,
            provider: "cloudinary",
          };
        }
        if (process.env.NODE_ENV === "production") {
          throw new Error(data.error?.message || "Cloudinary upload failed in production");
        }
        console.warn("Cloudinary upload failed in dev, falling back to local:", data);
      } catch (err) {
        if (process.env.NODE_ENV === "production") {
          throw err;
        }
        console.error("Cloudinary upload error in dev, falling back to local:", err);
      }
    }

    // Default Local Disk Storage Adapter
    // Saves customer artwork to protected directory (storage/uploads/custom-artwork)
    // Saves public media to public/uploads/<subfolder>/<filename>
    const isPrivate = subfolder === "custom-artwork";
    const uploadsDir = isPrivate
      ? path.join(process.cwd(), "storage", "uploads", subfolder)
      : path.join(process.cwd(), "public", "uploads", subfolder);

    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const filePath = path.join(uploadsDir, targetFilename);
    fs.writeFileSync(filePath, fileBuffer);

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
