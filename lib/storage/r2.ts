import crypto from "crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let r2Client: S3Client | null = null;

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl?: string;
}

export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = (process.env.R2_BUCKET_NAME || process.env.R2_BUCKET)?.trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL)
    ?.trim()
    .replace(/\/+$/, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }

  return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

export function isR2Configured(): boolean {
  return Boolean(getR2Config());
}

export function getR2Client(): { client: S3Client; config: R2Config } {
  const config = getR2Config();
  if (!config) {
    throw new Error(
      "Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET (or R2_BUCKET_NAME)."
    );
  }
  if (!r2Client) {
    r2Client = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }
  return { client: r2Client, config };
}

export function buildR2ObjectKey(
  folder: string,
  originalFilename: string
): string {
  const safeFolder = folder.toLowerCase().replace(/[^a-z0-9_-]/g, "") || "custom-artwork";
  const cleanName = originalFilename
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
  const stamp = new Date().toISOString().slice(0, 10);
  const rand = crypto.randomBytes(6).toString("hex");
  return `${safeFolder}/${stamp}/${rand}-${cleanName || "asset.png"}`;
}

export function resolveR2PublicUrl(key: string): string {
  const config = getR2Config();
  const cleanKey = key.replace(/^\/+/, "");
  if (config?.publicUrl) {
    return `${config.publicUrl}/${cleanKey}`;
  }
  return `/api/artwork/r2?key=${encodeURIComponent(cleanKey)}`;
}

export async function createR2PresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; key: string; publicUrl: string }> {
  const { client, config } = getR2Client();
  const cmd = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: params.key,
    ContentType: params.contentType,
  });

  const uploadUrl = await getSignedUrl(client, cmd, {
    expiresIn: params.expiresInSeconds ?? 300,
  });

  return {
    uploadUrl,
    key: params.key,
    publicUrl: resolveR2PublicUrl(params.key),
  };
}

export async function createR2PresignedReadUrl(
  key: string,
  expiresInSeconds = 3600
): Promise<string> {
  const { client, config } = getR2Client();
  const cmd = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: key,
  });
  return getSignedUrl(client, cmd, { expiresIn: expiresInSeconds });
}

export async function uploadBufferToR2(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<{ key: string; publicUrl: string }> {
  const { client, config } = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    })
  );
  return {
    key: params.key,
    publicUrl: resolveR2PublicUrl(params.key),
  };
}

export async function deleteR2Object(key: string): Promise<void> {
  const { client, config } = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    })
  );
}
