import { randomUUID } from "node:crypto";
import { getSupabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../utils/api-response.js";

export type StorageBucket = "customer-uploads" | "production-exports" | "product-assets";

export interface StoredFileResult {
  bucket: StorageBucket;
  path: string;
  signedUrl: string;
  byteSize: number;
  contentType: string;
}

export interface StorageProvider {
  uploadBuffer(params: {
    bucket: StorageBucket;
    path: string;
    buffer: Buffer;
    contentType: string;
    upsert?: boolean;
  }): Promise<StoredFileResult>;
  getSignedUrl(bucket: StorageBucket, path: string, expiresInSeconds?: number): Promise<string>;
}

/**
 * Production storage provider backed by Supabase Storage buckets.
 * Falls back cleanly to a local in-process store when Supabase is unconfigured in local dev/test.
 */
export class SupabaseStorageProvider implements StorageProvider {
  private readonly fallbackStore = new Map<string, { buffer: Buffer; contentType: string }>();

  async uploadBuffer(params: {
    bucket: StorageBucket;
    path: string;
    buffer: Buffer;
    contentType: string;
    upsert?: boolean;
  }): Promise<StoredFileResult> {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      this.fallbackStore.set(`${params.bucket}/${params.path}`, {
        buffer: params.buffer,
        contentType: params.contentType,
      });
      const base64 = params.buffer.toString("base64");
      return {
        bucket: params.bucket,
        path: params.path,
        signedUrl: `data:${params.contentType};base64,${base64}`,
        byteSize: params.buffer.byteLength,
        contentType: params.contentType,
      };
    }

    const { error } = await supabase.storage
      .from(params.bucket)
      .upload(params.path, params.buffer, {
        contentType: params.contentType,
        upsert: params.upsert ?? false,
      });

    if (error) {
      throw new AppError(500, "STORAGE_UPLOAD_FAILED", `Failed to store file: ${error.message}`);
    }

    const signedUrl = await this.getSignedUrl(params.bucket, params.path, 3600);
    return {
      bucket: params.bucket,
      path: params.path,
      signedUrl,
      byteSize: params.buffer.byteLength,
      contentType: params.contentType,
    };
  }

  async getSignedUrl(
    bucket: StorageBucket,
    path: string,
    expiresInSeconds = 3600
  ): Promise<string> {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      const local = this.fallbackStore.get(`${bucket}/${path}`);
      if (local) {
        return `data:${local.contentType};base64,${local.buffer.toString("base64")}`;
      }
      return `/api/v1/storage/local/${bucket}/${path}`;
    }

    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw new AppError(500, "STORAGE_URL_FAILED", "Could not generate signed asset URL.");
    }
    return data.signedUrl;
  }
}

export function buildCustomerAssetPath(userId: string, ext: string): string {
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase();
  return `${userId}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${safeExt}`;
}

export function buildProductionExportPath(
  userId: string,
  designId: string,
  versionNumber: number,
  surface: string
): string {
  const safeSurface = surface.replace(/[^a-z0-9_-]/gi, "").toLowerCase();
  return `${userId}/${designId}/v${versionNumber}/${safeSurface}-${randomUUID().slice(0, 8)}.png`;
}
