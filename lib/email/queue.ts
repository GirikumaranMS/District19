import crypto from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getEmailProvider, sanitizeEmailErrorMessage } from "@/lib/email/provider";
import { buildNewArrivalEmail, getBaseAppUrl } from "@/lib/email/templates";

export const EMAIL_PRIORITY = {
  AUTH: 1, // Password reset, welcome, email verification
  TRANSACTIONAL: 2, // Orders, statuses, refunds, payment failed, support queries
  MARKETING: 3, // New arrivals
} as const;

export type EmailCategory = "AUTH" | "ORDER" | "SUPPORT" | "MARKETING" | "SYSTEM";

export const RETRY_DELAYS_MS = [
  60 * 1000, // Retry 1: +1 minute
  5 * 60 * 1000, // Retry 2: +5 minutes
  15 * 60 * 1000, // Retry 3: +15 minutes
] as const;

export const MAX_EMAIL_ATTEMPTS = 4; // 1 initial attempt + 3 retries

// Ephemeral in-memory store ONLY for password reset emails so raw tokens/URLs
// are never persisted to EmailNotificationJob in Postgres.
const transientResetPayloadStore = new Map<string, { html: string; text: string; expiresAt: number }>();

function registerVercelWaitUntil(promise: Promise<unknown>) {
  try {
    const sym = Symbol.for("@vercel/request-context");
    const store = (globalThis as Record<symbol, { get?: () => { waitUntil?: (p: Promise<unknown>) => void } }>)[sym];
    const ctx = store?.get?.();
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(promise);
      return true;
    }
  } catch {
    // Not inside Vercel request context
  }
  return false;
}

export function getTodayUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getNextUtcDayStart(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 1, 0));
}

export function getEmailDailyCap(): number {
  const envCap = Number(process.env.EMAIL_DAILY_CAP || 450);
  if (Number.isFinite(envCap) && envCap >= 10) {
    return Math.floor(envCap);
  }
  return 450;
}

export function getReservedCriticalSlots(cap: number): number {
  return Math.min(50, Math.max(5, Math.floor(cap * 0.15)));
}

export function getRetryDelayMs(failedAttemptsSoFar: number): number {
  const idx = Math.max(0, Math.min(RETRY_DELAYS_MS.length - 1, failedAttemptsSoFar - 1));
  return RETRY_DELAYS_MS[idx];
}

function getUnsubscribeSecret(): string {
  const secret =
    process.env.EMAIL_UNSUBSCRIBE_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.NEXTAUTH_SECRET;

  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("EMAIL_UNSUBSCRIBE_SECRET or SESSION_SECRET must be set in production");
  }
  return "district19-dev-unsubscribe-secret-do-not-use-in-prod";
}

export function signUnsubscribeToken(email: string): string {
  const normalized = email.trim().toLowerCase();
  const payload = Buffer.from(JSON.stringify({ e: normalized, t: Date.now() }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getUnsubscribeSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  const parts = String(token || "").split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  try {
    const expected = crypto.createHmac("sha256", getUnsubscribeSecret()).update(payload).digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { e?: string };
    return typeof decoded.e === "string" && decoded.e.includes("@") ? decoded.e.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

export function buildUnsubscribeUrl(email: string): string {
  const token = signUnsubscribeToken(email);
  return `${getBaseAppUrl()}/unsubscribe?token=${encodeURIComponent(token)}`;
}

export interface EnqueueEmailInput {
  idempotencyKey: string;
  type: string;
  category: EmailCategory;
  priority?: number;
  recipient: string;
  subject: string;
  html: string;
  text: string;
  payloadMeta?: Record<string, unknown>;
  relatedEntity?: string;
  relatedEntityId?: string;
  dispatchNow?: boolean;
}

export interface EnqueueEmailResult {
  queued: boolean;
  duplicate?: boolean;
  jobId?: string;
}

function scheduleBackgroundDispatch(jobId: string) {
  const runner = processEmailQueue({ jobIds: [jobId], limit: 1 }).catch((err) => {
    console.error("[EmailQueue] Background dispatch failed:", sanitizeEmailErrorMessage(err));
  });
  registerVercelWaitUntil(runner);
}

/**
 * Enqueues a non-secret email notification in PostgreSQL with strict idempotency
 * and dispatches in the background. Duplicate idempotencyKey events are ignored cleanly.
 */
export async function enqueueEmail(input: EnqueueEmailInput): Promise<EnqueueEmailResult> {
  const recipient = input.recipient.trim().toLowerCase();
  if (!recipient || !recipient.includes("@")) {
    return { queued: false };
  }

  const provider = getEmailProvider();
  const priority =
    input.priority ??
    (input.category === "AUTH"
      ? EMAIL_PRIORITY.AUTH
      : input.category === "MARKETING"
        ? EMAIL_PRIORITY.MARKETING
        : EMAIL_PRIORITY.TRANSACTIONAL);

  try {
    const job = await prisma.emailNotificationJob.create({
      data: {
        idempotencyKey: input.idempotencyKey,
        type: input.type,
        category: input.category,
        priority,
        recipient,
        subject: input.subject.slice(0, 240),
        htmlBody: input.html,
        textBody: input.text,
        payloadJson: input.payloadMeta ? JSON.stringify(input.payloadMeta) : null,
        status: "PENDING",
        attempts: 0,
        maxAttempts: MAX_EMAIL_ATTEMPTS,
        nextAttemptAt: new Date(),
        provider: provider.name,
        relatedEntity: input.relatedEntity ?? null,
        relatedEntityId: input.relatedEntityId ?? null,
      },
      select: { id: true },
    });

    if (input.dispatchNow !== false) {
      scheduleBackgroundDispatch(job.id);
    }

    return { queued: true, jobId: job.id };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { queued: false, duplicate: true };
    }
    throw err;
  }
}

/**
 * Queues a password reset email while guaranteeing raw reset tokens/links are
 * NEVER persisted to EmailNotificationJob in the database.
 */
export async function enqueueTransientPasswordResetEmail(params: {
  idempotencyKey: string;
  recipient: string;
  subject: string;
  html: string;
  text: string;
  relatedEntity: string;
  relatedEntityId: string;
  dispatchNow?: boolean;
}): Promise<EnqueueEmailResult> {
  const recipient = params.recipient.trim().toLowerCase();
  if (!recipient || !recipient.includes("@")) {
    return { queued: false };
  }

  const provider = getEmailProvider();
  try {
    const job = await prisma.emailNotificationJob.create({
      data: {
        idempotencyKey: params.idempotencyKey,
        type: "PASSWORD_RESET",
        category: "AUTH",
        priority: EMAIL_PRIORITY.AUTH,
        recipient,
        subject: params.subject.slice(0, 240),
        htmlBody: "[REDACTED_PASSWORD_RESET_CONTENT]",
        textBody: "[REDACTED_PASSWORD_RESET_CONTENT]",
        payloadJson: JSON.stringify({ redacted: true, kind: "PASSWORD_RESET" }),
        status: "PENDING",
        attempts: 0,
        maxAttempts: MAX_EMAIL_ATTEMPTS,
        nextAttemptAt: new Date(),
        provider: provider.name,
        relatedEntity: params.relatedEntity,
        relatedEntityId: params.relatedEntityId,
      },
      select: { id: true },
    });

    transientResetPayloadStore.set(job.id, {
      html: params.html,
      text: params.text,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });

    if (params.dispatchNow !== false) {
      scheduleBackgroundDispatch(job.id);
    }

    return { queued: true, jobId: job.id };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { queued: false, duplicate: true };
    }
    throw err;
  }
}

export interface ProcessQueueResult {
  processed: number;
  sent: number;
  retried: number;
  failed: number;
  deferredCap: number;
  dailySent: number;
  dailyCap: number;
}

/**
 * Processes due email jobs strictly ordered by priority ASC (AUTH=1 > ORDER/SUPPORT=2 > MARKETING=3),
 * enforcing the daily quota cap and scheduling exponential retries (+1m, +5m, +15m).
 */
export async function processEmailQueue(options?: {
  limit?: number;
  jobIds?: string[];
  now?: Date;
}): Promise<ProcessQueueResult> {
  const now = options?.now ?? new Date();
  const limit = Math.min(100, Math.max(1, options?.limit ?? 25));
  const dailyCap = getEmailDailyCap();
  const reservedCriticalSlots = getReservedCriticalSlots(dailyCap);
  const dateKey = getTodayUtcDateKey(now);

  // Clean stale transient reset payloads
  for (const [k, v] of Array.from(transientResetPayloadStore.entries())) {
    if (v.expiresAt < now.getTime()) {
      transientResetPayloadStore.delete(k);
    }
  }

  let sentToday = await prisma.emailNotificationJob.count({
    where: { sentDateKey: dateKey, status: "SENT" },
  });

  const whereClause: Prisma.EmailNotificationJobWhereInput = options?.jobIds?.length
    ? {
        id: { in: options.jobIds },
        status: { in: ["PENDING", "DEFERRED_CAP"] },
      }
    : {
        status: { in: ["PENDING", "DEFERRED_CAP"] },
        nextAttemptAt: { lte: now },
      };

  const candidates = await prisma.emailNotificationJob.findMany({
    where: whereClause,
    orderBy: [{ priority: "asc" }, { nextAttemptAt: "asc" }, { createdAt: "asc" }],
    take: limit,
  });

  const provider = getEmailProvider();
  const stats: ProcessQueueResult = {
    processed: 0,
    sent: 0,
    retried: 0,
    failed: 0,
    deferredCap: 0,
    dailySent: sentToday,
    dailyCap,
  };

  for (const candidate of candidates) {
    // Atomic claim so concurrent workers or cron triggers never double-send
    const claimed = await prisma.emailNotificationJob.updateMany({
      where: { id: candidate.id, status: { in: ["PENDING", "DEFERRED_CAP"] } },
      data: { status: "PROCESSING" },
    });
    if (claimed.count === 0) continue;

    stats.processed += 1;

    // Enforce daily cap with priority reservation keeping Password Reset & Orders ahead of Marketing
    const marketingCutoff = Math.max(0, dailyCap - reservedCriticalSlots);
    const overCapForJob =
      candidate.priority >= EMAIL_PRIORITY.MARKETING
        ? sentToday >= marketingCutoff
        : sentToday >= dailyCap;

    if (overCapForJob) {
      await prisma.emailNotificationJob.update({
        where: { id: candidate.id },
        data: {
          status: "DEFERRED_CAP",
          nextAttemptAt: getNextUtcDayStart(now),
          lastError: `Daily email cap reached (${sentToday}/${dailyCap}); deferred to next UTC day`,
        },
      });
      stats.deferredCap += 1;
      continue;
    }

    let html = candidate.htmlBody;
    let text = candidate.textBody || "";

    if (candidate.type === "PASSWORD_RESET") {
      const transient = transientResetPayloadStore.get(candidate.id);
      if (!transient) {
        await prisma.emailNotificationJob.update({
          where: { id: candidate.id },
          data: {
            status: "FAILED",
            lastError: "Transient password reset payload expired or unavailable in runtime",
          },
        });
        stats.failed += 1;
        continue;
      }
      html = transient.html;
      text = transient.text;
    }

    let headers: Record<string, string> | undefined;
    if (candidate.type === "NEW_ARRIVAL" && candidate.payloadJson) {
      try {
        const meta = JSON.parse(candidate.payloadJson) as { unsubscribeUrl?: string };
        if (meta.unsubscribeUrl) {
          headers = {
            "List-Unsubscribe": `<${meta.unsubscribeUrl}>, <mailto:district19official@gmail.com?subject=Unsubscribe>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          };
        }
      } catch {
        // ignore invalid metadata
      }
    }

    const sendRes = await provider.send({
      to: candidate.recipient,
      subject: candidate.subject,
      html,
      text,
      headers,
    });

    if (sendRes.success) {
      transientResetPayloadStore.delete(candidate.id);
      sentToday += 1;
      await prisma.emailNotificationJob.update({
        where: { id: candidate.id },
        data: {
          status: "SENT",
          attempts: candidate.attempts + 1,
          sentAt: now,
          sentDateKey: dateKey,
          provider: sendRes.provider,
          providerMessageId: sendRes.messageId || null,
          lastError: null,
        },
      });
      stats.sent += 1;
      continue;
    }

    const nextAttempts = candidate.attempts + 1;
    const canRetry = sendRes.retryable !== false && nextAttempts < candidate.maxAttempts;

    if (canRetry) {
      const delayMs = getRetryDelayMs(nextAttempts);
      await prisma.emailNotificationJob.update({
        where: { id: candidate.id },
        data: {
          status: "PENDING",
          attempts: nextAttempts,
          nextAttemptAt: new Date(now.getTime() + delayMs),
          provider: sendRes.provider,
          lastError: sanitizeEmailErrorMessage(sendRes.error),
        },
      });
      stats.retried += 1;
    } else {
      transientResetPayloadStore.delete(candidate.id);
      await prisma.emailNotificationJob.update({
        where: { id: candidate.id },
        data: {
          status: "FAILED",
          attempts: nextAttempts,
          provider: sendRes.provider,
          lastError: sanitizeEmailErrorMessage(sendRes.error),
        },
      });
      stats.failed += 1;
    }
  }

  stats.dailySent = sentToday;
  return stats;
}

/**
 * Queues a "Just dropped" New Arrival campaign for all opted-in recipients
 * (User.marketingOptIn=true + active NewsletterSubscriber), strictly deduplicated
 * per (productId, email) with an HMAC-signed one-click unsubscribe link.
 */
export async function enqueueNewArrivalCampaign(params: {
  productId: string;
  productName: string;
  slug: string;
  price: number;
  imageUrl?: string | null;
}): Promise<{ recipientCount: number; queuedCount: number; skippedDuplicates: number }> {
  const [optedInUsers, activeSubscribers, optedOutUsers] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true, marketingOptIn: true },
      select: { email: true },
    }),
    prisma.newsletterSubscriber.findMany({
      where: { isActive: true },
      select: { email: true },
    }),
    prisma.user.findMany({
      where: { marketingOptIn: false },
      select: { email: true },
    }),
  ]);

  const optedOutSet = new Set(optedOutUsers.map((u) => u.email.trim().toLowerCase()));
  const recipientSet = new Set<string>();

  for (const u of optedInUsers) {
    const email = u.email.trim().toLowerCase();
    if (email.includes("@")) recipientSet.add(email);
  }
  for (const s of activeSubscribers) {
    const email = s.email.trim().toLowerCase();
    if (email.includes("@") && !optedOutSet.has(email)) {
      recipientSet.add(email);
    }
  }

  const productUrl = `${getBaseAppUrl()}/product/${encodeURIComponent(params.slug)}`;
  let queuedCount = 0;
  let skippedDuplicates = 0;

  for (const recipient of Array.from(recipientSet)) {
    const unsubscribeUrl = buildUnsubscribeUrl(recipient);
    const rendered = buildNewArrivalEmail({
      productName: params.productName,
      price: params.price,
      productUrl,
      imageUrl: params.imageUrl,
      unsubscribeUrl,
    });

    const res = await enqueueEmail({
      idempotencyKey: `new-arrival:${params.productId}:${recipient}`,
      type: "NEW_ARRIVAL",
      category: "MARKETING",
      priority: EMAIL_PRIORITY.MARKETING,
      recipient,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      payloadMeta: {
        productId: params.productId,
        productName: params.productName,
        price: params.price,
        unsubscribeUrl,
      },
      relatedEntity: "Product",
      relatedEntityId: params.productId,
      dispatchNow: false, // Drain cleanly via background batch below
    });

    if (res.queued) queuedCount += 1;
    else if (res.duplicate) skippedDuplicates += 1;
  }

  if (queuedCount > 0) {
    const drainPromise = processEmailQueue({ limit: Math.min(50, queuedCount) }).catch((err) => {
      console.error("[EmailQueue] New arrival batch dispatch error:", sanitizeEmailErrorMessage(err));
    });
    registerVercelWaitUntil(drainPromise);
  }

  return {
    recipientCount: recipientSet.size,
    queuedCount,
    skippedDuplicates,
  };
}
