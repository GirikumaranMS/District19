export type UploadScope = "artwork" | "admin";

export interface UploadedImageResult {
  url: string;
  key?: string;
  filename?: string;
  size: number;
  mimeType: string;
  provider?: "r2" | "local";
}

const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const SERVER_PROXY_LIMIT_BYTES = 4 * 1024 * 1024; // Stay under Vercel 4.5MB body cap when proxying

/**
 * Client-side image uploader for Custom Studio artwork and Admin media.
 * Uses direct R2 presigned PUT for large files when R2 is configured, and
 * falls back cleanly to POST /api/upload (which handles both R2 & local dev disk).
 */
export async function uploadImage(
  file: File,
  scope: UploadScope = "artwork",
  options?: { folder?: string }
): Promise<UploadedImageResult> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Unsupported file. Please upload a PNG, JPEG, or WebP image.");
  }

  const maxBytes = scope === "artwork" ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit. Please upload a smaller image.`
    );
  }

  const folder =
    options?.folder?.trim() || (scope === "admin" ? "products" : "custom-artwork");

  // Use direct R2 presigned PUT when file exceeds serverless proxy cap
  if (file.size > SERVER_PROXY_LIMIT_BYTES) {
    const presignRes = await fetch("/api/upload/presign", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-district19-client": scope === "admin" ? "admin" : "web",
      },
      body: JSON.stringify({
        filename: file.name || "asset.png",
        contentType: file.type,
        folder,
        fileSizeBytes: file.size,
      }),
    });

    if (presignRes.ok) {
      const presigned = await presignRes.json();
      if (presigned?.uploadUrl && presigned?.publicUrl) {
        const putRes = await fetch(presigned.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error("Direct cloud upload failed. Check your R2 bucket CORS configuration.");
        }
        return {
          url: presigned.publicUrl,
          key: presigned.key,
          filename: file.name,
          size: file.size,
          mimeType: file.type,
          provider: "r2",
        };
      }
    } else if (presignRes.status !== 503 && presignRes.status !== 401) {
      const errData = await presignRes.json().catch(() => ({}));
      throw new Error(errData.message || "Could not prepare cloud upload.");
    }
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const res = await fetch("/api/upload", {
    method: "POST",
    headers: {
      "x-district19-client": scope === "admin" ? "admin" : "web",
    },
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.message || "Upload failed. Please try again.");
  }

  return {
    url: data.url,
    filename: data.filename,
    size: data.size ?? file.size,
    mimeType: data.mimeType ?? file.type,
  };
}
