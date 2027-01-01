import crypto from "crypto";
import prisma from "@/lib/db/prisma";

export type TechLogLevel = "INFO" | "WARN" | "ERROR" | "SECURITY";
export type TechLogCategory =
  | "auth"
  | "webhook"
  | "r2"
  | "redis"
  | "cashfree"
  | "cron"
  | "http"
  | "uptime"
  | "system";

const SENSITIVE_KEY_RE =
  /(secret|password|passwd|token|signature|authorization|cookie|hash|salt|api_key|apikey|client_secret|service_role)/i;
const EMAIL_RE = /([a-zA-Z0-9._%+-])[a-zA-Z0-9._%+-]*(@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
const PHONE_RE = /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}\b/g;

export function maskEmail(email: string | null | undefined): string {
  if (!email) return "anonymous";
  const clean = email.trim();
  const at = clean.indexOf("@");
  if (at <= 0) return "***";
  const local = clean.slice(0, at);
  const domain = clean.slice(at);
  return `${local.slice(0, 2)}${local.length > 2 ? "***" : "*"}${domain}`;
}

export function maskIp(ip: string | null | undefined): string {
  if (!ip) return "unknown";
  const clean = ip.trim();
  if (clean.includes(".")) {
    const parts = clean.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.***.${parts[3]}`;
  }
  if (clean.includes(":")) {
    const parts = clean.split(":");
    return `${parts.slice(0, 2).join(":")}:****:${parts[parts.length - 1] || ""}`;
  }
  return hashIpPrefix(clean);
}

export function hashIpPrefix(ip: string | null | undefined): string {
  if (!ip) return "none";
  return crypto.createHash("sha256").update(ip.trim()).digest("hex").slice(0, 12);
}

export function maskStringPii(raw: string): string {
  return raw
    .replace(EMAIL_RE, (_m, first, domain) => `${first}***${domain}`)
    .replace(PHONE_RE, (m) => `${m.slice(0, 3)}*****${m.slice(-2)}`);
}

export function sanitizeTechMetadata(input: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated]";
  if (input === null || input === undefined) return input;
  if (typeof input === "string") return maskStringPii(input.slice(0, 500));
  if (typeof input === "number" || typeof input === "boolean") return input;
  if (Array.isArray(input)) {
    return input.slice(0, 25).map((item) => sanitizeTechMetadata(item, depth + 1));
  }
  if (typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>).slice(0, 30)) {
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = sanitizeTechMetadata(val, depth + 1);
      }
    }
    return out;
  }
  return String(input);
}

export async function recordTechLog(params: {
  level?: TechLogLevel;
  category: TechLogCategory;
  message: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
  actorEmail?: string | null;
}): Promise<void> {
  try {
    const safeMeta = params.metadata ? sanitizeTechMetadata(params.metadata) : null;
    await prisma.techLogEntry.create({
      data: {
        level: params.level || "INFO",
        category: params.category,
        message: maskStringPii(params.message).slice(0, 500),
        metadataJson: safeMeta ? JSON.stringify(safeMeta).slice(0, 2000) : null,
        ipHash: params.ip ? maskIp(params.ip) : null,
        actorMasked: params.actorEmail ? maskEmail(params.actorEmail) : null,
      },
    });
  } catch (err) {
    console.error("[tech/logs] Failed recording tech log:", err instanceof Error ? err.message : err);
  }
}
