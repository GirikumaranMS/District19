import prisma from "@/lib/db/prisma";
import { getCachedServiceCheck } from "@/lib/tech/cache";
import { maskEmail, maskIp, maskStringPii, sanitizeTechMetadata } from "@/lib/tech/logs";

async function probeHeaders(url: string): Promise<{
  ok: boolean;
  status: number | null;
  headers: Record<string, string | null>;
  error?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      cache: "no-store",
    });
    const keys = [
      "strict-transport-security",
      "x-content-type-options",
      "x-frame-options",
      "referrer-policy",
      "content-security-policy",
      "permissions-policy",
      "x-robots-tag",
      "x-powered-by",
    ];
    const headers: Record<string, string | null> = {};
    for (const k of keys) {
      headers[k] = res.headers.get(k);
    }
    return { ok: res.ok, status: res.status, headers };
  } catch (err: any) {
    return { ok: false, status: null, headers: {}, error: err?.message || "Probe timeout" };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkSecurityHeaders(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "security_headers",
    900, // 15 min
    async () => {
      const rootDomain = (process.env.ROOT_DOMAIN || "district19.in")
        .trim()
        .replace(/^https?:\/\//i, "")
        .replace(/^www\./i, "")
        .split("/")[0];

      const baseUrl =
        process.env.NODE_ENV === "production"
          ? `https://${rootDomain}`
          : (process.env.NEXT_PUBLIC_APP_URL || `https://${rootDomain}`).replace(/\/$/, "");

      const t0 = performance.now();
      const [homeProbe, techProbe] = await Promise.all([
        probeHeaders(`${baseUrl}/`),
        probeHeaders(`${baseUrl}/tech/login`),
      ]);
      const latencyMs = Math.round(performance.now() - t0);

      const expected = [
        {
          header: "strict-transport-security",
          present: Boolean(homeProbe.headers["strict-transport-security"]),
          value: homeProbe.headers["strict-transport-security"],
          recommended: "max-age=31536000; includeSubDomains",
        },
        {
          header: "x-content-type-options",
          present: Boolean(homeProbe.headers["x-content-type-options"]),
          value: homeProbe.headers["x-content-type-options"],
          recommended: "nosniff",
        },
        {
          header: "x-frame-options",
          present: Boolean(homeProbe.headers["x-frame-options"]),
          value: homeProbe.headers["x-frame-options"],
          recommended: "SAMEORIGIN",
        },
        {
          header: "referrer-policy",
          present: Boolean(homeProbe.headers["referrer-policy"]),
          value: homeProbe.headers["referrer-policy"],
          recommended: "strict-origin-when-cross-origin",
        },
        {
          header: "content-security-policy",
          present: Boolean(homeProbe.headers["content-security-policy"]),
          value: homeProbe.headers["content-security-policy"],
          recommended: "Restrictive script/connect policy",
        },
        {
          header: "x-robots-tag (/tech/login)",
          present: Boolean(techProbe.headers["x-robots-tag"]?.includes("noindex")),
          value: techProbe.headers["x-robots-tag"],
          recommended: "noindex, nofollow",
        },
      ];

      const presentCount = expected.filter((h) => h.present).length;

      return {
        status: !homeProbe.ok ? "down" : presentCount >= 4 ? "up" : "degraded",
        latencyMs,
        summary: `${presentCount}/${expected.length} recommended security headers active on ${baseUrl}`,
        data: {
          targetUrl: baseUrl,
          homeStatus: homeProbe.status,
          techLoginStatus: techProbe.status,
          poweredByExposed: Boolean(homeProbe.headers["x-powered-by"]),
          presentCount,
          totalChecks: expected.length,
          checks: expected,
        },
      };
    },
    opts
  );
}

function maskRateLimitKey(rawKey: string): string {
  const clean = rawKey.trim();
  const colon = clean.indexOf(":");
  if (colon === -1) return maskStringPii(clean);
  const prefix = clean.slice(0, colon);
  const val = clean.slice(colon + 1);
  if (prefix.includes("ip")) return `${prefix}:${maskIp(val)}`;
  if (val.includes("@")) return `${prefix}:${maskEmail(val.replace(/^admin:/i, ""))}`;
  return `${prefix}:${val.slice(0, 3)}***`;
}

export async function getSecurityAndLogsSnapshot(params: {
  q?: string;
  level?: string;
  category?: string;
  limit?: number;
  forceHeaderProbe?: boolean;
  checkedBy?: string;
}) {
  const q = (params.q || "").trim();
  const level = (params.level || "ALL").toUpperCase();
  const category = (params.category || "ALL").toLowerCase();
  const takeLimit = Math.min(150, Math.max(10, params.limit || 60));

  const logWhere: any = {};
  if (level !== "ALL") logWhere.level = level;
  if (category !== "all") logWhere.category = category;
  if (q) {
    logWhere.OR = [
      { message: { contains: q, mode: "insensitive" } },
      { category: { contains: q, mode: "insensitive" } },
      { metadataJson: { contains: q, mode: "insensitive" } },
    ];
  }

  const now = new Date();
  const [headerCheck, rateLimitRows, securityLockoutAudits, recentAudits, logs, failedLogins24h] =
    await Promise.all([
      checkSecurityHeaders({ force: params.forceHeaderProbe, checkedBy: params.checkedBy }),
      prisma.rateLimitAttempt.findMany({
        orderBy: [{ attempts: "desc" }, { updatedAt: "desc" }],
        take: 25,
      }),
      prisma.auditLog.count({
        where: {
          action: "SECURITY_LOCKOUT",
          createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.auditLog.findMany({
        where: q
          ? {
              OR: [
                { action: { contains: q, mode: "insensitive" } },
                { entity: { contains: q, mode: "insensitive" } },
              ],
            }
          : {},
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.techLogEntry.findMany({
        where: logWhere,
        orderBy: { createdAt: "desc" },
        take: takeLimit,
      }),
      prisma.techLogEntry.count({
        where: {
          category: "auth",
          level: "SECURITY",
          createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

  const activeLockoutsCount = rateLimitRows.filter(
    (r) => r.lockedUntil && r.lockedUntil > now
  ).length;

  return {
    headerCheck,
    stats: {
      failedLogins24h,
      lockouts24h: securityLockoutAudits,
      activeLockoutsCount,
      rateLimitEntriesCount: rateLimitRows.length,
    },
    rateLimits: rateLimitRows.map((r) => ({
      id: r.id,
      maskedKey: maskRateLimitKey(r.key),
      type: r.type,
      attempts: r.attempts,
      isLocked: Boolean(r.lockedUntil && r.lockedUntil > now),
      lockedUntil: r.lockedUntil?.toISOString() || null,
      updatedAt: r.updatedAt.toISOString(),
    })),
    auditLogs: recentAudits.map((a) => ({
      id: a.id,
      action: a.action,
      entity: a.entity,
      entityId: a.entityId ? `${a.entityId.slice(0, 8)}…` : null,
      actorMasked: maskEmail(a.actorEmail),
      actorRole: a.actorRole || "ANONYMOUS",
      ipMasked: maskIp(a.ipAddress),
      details: a.afterState
        ? (() => {
            try {
              return JSON.stringify(sanitizeTechMetadata(JSON.parse(a.afterState)));
            } catch {
              return maskStringPii(a.afterState.slice(0, 200));
            }
          })()
        : null,
      createdAt: a.createdAt.toISOString(),
    })),
    logs: logs.map((l) => ({
      id: l.id,
      level: l.level,
      category: l.category,
      message: maskStringPii(l.message),
      metadataJson: l.metadataJson
        ? (() => {
            try {
              return JSON.stringify(sanitizeTechMetadata(JSON.parse(l.metadataJson)));
            } catch {
              return maskStringPii(l.metadataJson);
            }
          })()
        : null,
      ipMasked: l.ipHash || null,
      actorMasked: l.actorMasked || null,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}
