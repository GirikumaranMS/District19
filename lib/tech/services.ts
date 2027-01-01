import crypto from "crypto";
import dns from "dns/promises";
import tls from "tls";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import prisma from "@/lib/db/prisma";
import {
  getRedisClient,
  getRedisHealthInfo,
  isRedisConfigured,
} from "@/lib/cache/redis";
import {
  getR2Client,
  getR2Config,
  isR2Configured,
  resolveR2PublicUrl,
} from "@/lib/storage/r2";
import {
  fetchCashfreeOrder,
  getCashfreeBaseUrl,
  getCashfreeConfig,
  getCashfreeEnv,
  isCashfreeConfigured,
} from "@/lib/cashfree/client";
import { getCachedServiceCheck, type CheckEnvelope, type ServiceStatus } from "@/lib/tech/cache";
import { recordTechLog } from "@/lib/tech/logs";

const FETCH_TIMEOUT_MS = 5000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

export function getCheckTtlSeconds(service: string): number {
  switch (service) {
    case "vercel":
      return 180; // 3 min
    case "domain":
      return 1800; // 30 min
    case "redis":
      return 60; // 1 min
    case "r2":
      return 300; // 5 min
    case "cashfree":
      return 180; // 3 min
    case "database":
      return 60; // 1 min
    default:
      return 180;
  }
}

// ── 1. Database Check ──────────────────────────────────────────────────────
export async function checkDatabase(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "database",
    getCheckTtlSeconds("database"),
    async () => {
      const t0 = performance.now();
      try {
        await prisma.$queryRaw`SELECT 1`;
        const versionRows = await prisma
          .$queryRaw<Array<{ version: string }>>`SELECT version()`
          .catch(() => []);
        const latencyMs = Math.round(performance.now() - t0);
        return {
          status: latencyMs > 1500 ? "degraded" : "up",
          latencyMs,
          summary: `PostgreSQL connected (${latencyMs} ms)`,
          data: {
            connected: true,
            serverVersion: versionRows[0]?.version || "PostgreSQL",
            poolerMode: (process.env.DATABASE_URL || "").includes("6543")
              ? "Supabase Transaction Pooler (6543)"
              : "Direct PostgreSQL",
          },
        };
      } catch (err: any) {
        return {
          status: "down",
          latencyMs: Math.round(performance.now() - t0),
          summary: "PostgreSQL query failed",
          data: {
            connected: false,
            error: err?.message || "Connection failure",
          },
        };
      }
    },
    opts
  );
}

// ── 2. Vercel Deployment & Plan Check ──────────────────────────────────────
export async function checkVercel(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "vercel",
    getCheckTtlSeconds("vercel"),
    async () => {
      const token = process.env.VERCEL_TOKEN?.trim();
      const projectId = process.env.VERCEL_PROJECT_ID?.trim();
      const teamId = process.env.VERCEL_TEAM_ID?.trim();

      const runtimeEnvFallback = {
        vercelEnv: process.env.VERCEL_ENV || null,
        commitSha: process.env.VERCEL_GIT_COMMIT_SHA || null,
        commitRef: process.env.VERCEL_GIT_COMMIT_REF || null,
        commitMessage: process.env.VERCEL_GIT_COMMIT_MESSAGE || null,
        region: process.env.VERCEL_REGION || null,
        url: process.env.VERCEL_URL || null,
      };

      if (!token || !projectId) {
        return {
          status: "not_configured",
          latencyMs: null,
          summary: "Set VERCEL_TOKEN (read-only) and VERCEL_PROJECT_ID in server env",
          data: {
            configured: false,
            missing: [
              ...(!token ? ["VERCEL_TOKEN"] : []),
              ...(!projectId ? ["VERCEL_PROJECT_ID"] : []),
            ],
            runtimeEnv: runtimeEnvFallback,
            deployments: [],
            planNote: null,
          },
        };
      }

      const t0 = performance.now();
      const qs = new URLSearchParams({ projectId, limit: "15" });
      if (teamId) qs.set("teamId", teamId);

      try {
        const res = await fetchWithTimeout(
          `https://api.vercel.com/v6/deployments?${qs.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const latencyMs = Math.round(performance.now() - t0);

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          return {
            status: res.status === 401 || res.status === 403 ? "degraded" : "down",
            latencyMs,
            summary: `Vercel API returned HTTP ${res.status}`,
            data: {
              configured: true,
              error: `HTTP ${res.status}: ${text.slice(0, 180)}`,
              runtimeEnv: runtimeEnvFallback,
              deployments: [],
            },
          };
        }

        const json = (await res.json()) as { deployments?: Array<any> };
        const rawDeps = Array.isArray(json.deployments) ? json.deployments : [];
        const deployments = rawDeps.map((d) => {
          const created = typeof d.created === "number" ? d.created : d.createdAt;
          const ready = typeof d.ready === "number" ? d.ready : null;
          const buildDurationSec =
            created && ready && ready > created
              ? Math.round((ready - created) / 1000)
              : null;
          return {
            uid: String(d.uid || d.id || ""),
            url: String(d.url || ""),
            state: String(d.state || d.readyState || "UNKNOWN"),
            target: d.target || "preview",
            createdAt: created ? new Date(created).toISOString() : null,
            readyAt: ready ? new Date(ready).toISOString() : null,
            buildDurationSec,
            commitSha: d.meta?.githubCommitSha || null,
            commitMessage: d.meta?.githubCommitMessage || null,
            commitAuthor: d.meta?.githubCommitAuthorName || null,
            branch: d.meta?.githubCommitRef || null,
            errorCode: d.errorCode || null,
            errorMessage: d.errorMessage || null,
          };
        });

        // Probe project metadata & usage/billing endpoint cleanly (Hobby plan may restrict team usage)
        let projectPlan: string | null = null;
        let planUsageNote: string | null = null;
        let framework: string | null = null;

        try {
          const projQs = teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
          const projRes = await fetchWithTimeout(
            `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}${projQs}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (projRes.ok) {
            const pJson = await projRes.json();
            framework = pJson.framework || null;
            projectPlan = pJson.accountId ? "Project linked" : null;
          }
        } catch {
          // non-fatal
        }

        try {
          const usageUrl = teamId
            ? `https://api.vercel.com/v2/usage?teamId=${encodeURIComponent(teamId)}`
            : `https://api.vercel.com/v2/usage`;
          const uRes = await fetchWithTimeout(usageUrl, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!uRes.ok) {
            planUsageNote =
              uRes.status === 402 || uRes.status === 403 || uRes.status === 404
                ? "Vercel billing usage & historical runtime function log streams are restricted on Hobby / token scope."
                : `Usage endpoint returned HTTP ${uRes.status}`;
          }
        } catch {
          planUsageNote = "Vercel usage probe timed out.";
        }

        const latest = deployments[0] || null;
        const latestFailed = latest && ["ERROR", "CANCELED"].includes(latest.state.toUpperCase());
        const status: ServiceStatus = latestFailed ? "degraded" : "up";

        return {
          status,
          latencyMs,
          summary: latest
            ? `Latest ${latest.target}: ${latest.state} (${deployments.length} deployments)`
            : "Vercel API reachable (no deployments found)",
          data: {
            configured: true,
            framework,
            projectPlan,
            planUsageNote,
            runtimeEnv: runtimeEnvFallback,
            deployments,
            buildErrorsCount: deployments.filter((d) => d.state === "ERROR" || d.errorMessage).length,
          },
        };
      } catch (err: any) {
        return {
          status: "down",
          latencyMs: Math.round(performance.now() - t0),
          summary: "Failed connecting to Vercel API",
          data: {
            configured: true,
            error: err?.message || "Vercel network timeout",
            runtimeEnv: runtimeEnvFallback,
            deployments: [],
          },
        };
      }
    },
    opts
  );
}

// ── 3. Domain, DNS, SSL Expiry & Canonical Redirect Check ──────────────────
async function inspectTlsCert(
  hostname: string
): Promise<{
  ok: boolean;
  issuer?: string;
  subject?: string;
  validFrom?: string;
  validTo?: string;
  daysRemaining?: number;
  error?: string;
}> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: hostname, port: 443, servername: hostname, rejectUnauthorized: false },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          socket.end();
          if (!cert || !cert.valid_to) {
            resolve({ ok: false, error: "No TLS certificate returned" });
            return;
          }
          const validToDate = new Date(cert.valid_to);
          const daysRemaining = Math.floor(
            (validToDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
          );
          resolve({
            ok: socket.authorized || daysRemaining > 0,
            issuer: String(
              (Array.isArray(cert.issuer?.O) ? cert.issuer?.O[0] : cert.issuer?.O) ||
                (Array.isArray(cert.issuer?.CN) ? cert.issuer?.CN[0] : cert.issuer?.CN) ||
                "Unknown CA"
            ),
            subject: String(
              (Array.isArray(cert.subject?.CN) ? cert.subject?.CN[0] : cert.subject?.CN) ||
                hostname
            ),
            validFrom: cert.valid_from ? new Date(cert.valid_from).toISOString() : undefined,
            validTo: validToDate.toISOString(),
            daysRemaining,
          });
        } catch (err: any) {
          socket.end();
          resolve({ ok: false, error: err?.message || "Cert read failed" });
        }
      }
    );
    socket.setTimeout(4000, () => {
      socket.destroy();
      resolve({ ok: false, error: "TLS handshake timed out" });
    });
    socket.on("error", (err) => {
      resolve({ ok: false, error: err.message });
    });
  });
}

async function probeRedirect(
  url: string
): Promise<{ status: number | null; location: string | null; error?: string }> {
  try {
    const res = await fetchWithTimeout(url, { method: "HEAD", redirect: "manual" }, 4000);
    return { status: res.status, location: res.headers.get("location") };
  } catch (err: any) {
    return { status: null, location: null, error: err?.message || "Probe failed" };
  }
}

export async function checkDomain(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "domain",
    getCheckTtlSeconds("domain"),
    async () => {
      const rootDomain = (process.env.ROOT_DOMAIN || "district19.in")
        .trim()
        .replace(/^https?:\/\//i, "")
        .replace(/^www\./i, "")
        .split("/")[0];

      const t0 = performance.now();
      const [aRes, aaaaRes, cnameWwwRes, mxRes, nsRes, txtRes, dmarcRes, tlsRes, httpRedir, wwwRedir, rdapRes] =
        await Promise.all([
          dns.resolve4(rootDomain).catch(() => [] as string[]),
          dns.resolve6(rootDomain).catch(() => [] as string[]),
          dns.resolveCname(`www.${rootDomain}`).catch(() => [] as string[]),
          dns.resolveMx(rootDomain).catch(() => [] as Array<{ exchange: string; priority: number }>),
          dns.resolveNs(rootDomain).catch(() => [] as string[]),
          dns.resolveTxt(rootDomain).catch(() => [] as string[][]),
          dns.resolveTxt(`_dmarc.${rootDomain}`).catch(() => [] as string[][]),
          inspectTlsCert(rootDomain),
          probeRedirect(`http://${rootDomain}/`),
          probeRedirect(`https://www.${rootDomain}/`),
          fetchWithTimeout(`https://rdap.org/domain/${encodeURIComponent(rootDomain)}`, {}, 4500)
            .then(async (r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);

      let domainExpiryIso: string | null = null;
      let domainDaysRemaining: number | null = null;
      let registrar: string | null = null;

      if (rdapRes && Array.isArray(rdapRes.events)) {
        const exp = rdapRes.events.find((ev: any) => ev.eventAction === "expiration");
        if (exp?.eventDate) {
          const dt = new Date(exp.eventDate);
          if (!Number.isNaN(dt.getTime())) {
            domainExpiryIso = dt.toISOString();
            domainDaysRemaining = Math.floor((dt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
          }
        }
        const registrarEntity = Array.isArray(rdapRes.entities)
          ? rdapRes.entities.find((e: any) => Array.isArray(e.roles) && e.roles.includes("registrar"))
          : null;
        if (registrarEntity?.vcardArray?.[1]) {
          const fnEntry = registrarEntity.vcardArray[1].find((x: any) => x[0] === "fn");
          if (fnEntry?.[3]) registrar = String(fnEntry[3]);
        }
      }

      const httpsRedirectOk =
        Boolean(httpRedir.status && [301, 302, 307, 308].includes(httpRedir.status)) &&
        Boolean(httpRedir.location?.startsWith("https://"));

      const wwwRedirectOk =
        Boolean(wwwRedir.status && [301, 302, 307, 308].includes(wwwRedir.status)) &&
        Boolean(
          wwwRedir.location &&
            !wwwRedir.location.includes(`www.${rootDomain}`) &&
            wwwRedir.location.includes(rootDomain)
        );

      const warnings: Array<{ tier: "30d" | "14d" | "7d" | "expired"; target: string; days: number }> = [];
      for (const [label, days] of [
        ["SSL Certificate", tlsRes.daysRemaining],
        ["Domain Registration", domainDaysRemaining],
      ] as Array<[string, number | undefined | null]>) {
        if (typeof days === "number") {
          if (days <= 0) warnings.push({ tier: "expired", target: label, days });
          else if (days <= 7) warnings.push({ tier: "7d", target: label, days });
          else if (days <= 14) warnings.push({ tier: "14d", target: label, days });
          else if (days <= 30) warnings.push({ tier: "30d", target: label, days });
        }
      }

      const latencyMs = Math.round(performance.now() - t0);
      let status: ServiceStatus = "up";
      if (!tlsRes.ok || aRes.length === 0 || warnings.some((w) => w.tier === "expired" || w.tier === "7d")) {
        status = !tlsRes.ok && aRes.length === 0 ? "down" : "degraded";
      } else if (!httpsRedirectOk || !wwwRedirectOk || warnings.length > 0) {
        status = "degraded";
      }

      return {
        status,
        latencyMs,
        summary: `SSL ${
          typeof tlsRes.daysRemaining === "number" ? `${tlsRes.daysRemaining}d left` : "checked"
        } · ${aRes.length} A record(s) · HTTPS ${httpsRedirectOk ? "OK" : "check"} · www ${
          wwwRedirectOk ? "OK" : "check"
        }`,
        data: {
          domain: rootDomain,
          dns: {
            a: aRes,
            aaaa: aaaaRes,
            wwwCname: cnameWwwRes,
            mx: mxRes,
            ns: nsRes,
            txt: txtRes.map((chunk) => chunk.join("")),
            dmarc: dmarcRes.map((chunk) => chunk.join("")),
          },
          ssl: tlsRes,
          domainRegistration: {
            expiryIso: domainExpiryIso,
            daysRemaining: domainDaysRemaining,
            registrar,
            source: domainExpiryIso ? "RDAP" : "Unavailable from RDAP registry",
          },
          redirects: {
            httpsRedirectOk,
            httpProbe: httpRedir,
            wwwRedirectOk,
            wwwProbe: wwwRedir,
          },
          expiryWarnings: warnings,
        },
      };
    },
    opts
  );
}

// ── 4. Redis Check ─────────────────────────────────────────────────────────
function parseRedisInfoBlock(raw: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx > 0) {
      map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }
  return map;
}

export async function checkRedis(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "redis",
    getCheckTtlSeconds("redis"),
    async () => {
      if (!isRedisConfigured()) {
        return {
          status: "not_configured",
          latencyMs: null,
          summary: "REDIS_URL is not configured (storefront uses PostgreSQL fallback)",
          data: { configured: false, connected: false },
        };
      }

      const health = await getRedisHealthInfo();
      const client = getRedisClient();
      if (!health.connected || !client) {
        return {
          status: "down",
          latencyMs: health.pingMs,
          summary: "Redis configured but unreachable",
          data: {
            configured: true,
            connected: false,
            error: "Connection failed or circuit breaker open",
          },
        };
      }

      try {
        const [dbSize, memoryRaw, statsRaw, serverRaw] = await Promise.all([
          client.dbsize().catch(() => null),
          client.info("memory").catch(() => ""),
          client.info("stats").catch(() => ""),
          client.info("server").catch(() => ""),
        ]);

        const mem = parseRedisInfoBlock(memoryRaw);
        const stats = parseRedisInfoBlock(statsRaw);
        const srv = parseRedisInfoBlock(serverRaw);

        const hits = Number(stats.keyspace_hits || 0);
        const misses = Number(stats.keyspace_misses || 0);
        const hitRatePct =
          hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : null;

        return {
          status: health.pingMs && health.pingMs > 250 ? "degraded" : "up",
          latencyMs: health.pingMs !== null ? Math.round(health.pingMs) : null,
          summary: `Connected (${health.pingMs ?? "?"} ms) · ${dbSize ?? "?"} keys · ${
            mem.used_memory_human || "N/A"
          }`,
          data: {
            configured: true,
            connected: true,
            pingMs: health.pingMs,
            keyCount: dbSize,
            usedMemoryHuman: mem.used_memory_human || null,
            peakMemoryHuman: mem.used_memory_peak_human || null,
            maxMemoryHuman: mem.maxmemory_human || null,
            evictedKeys: Number(stats.evicted_keys || 0),
            keyspaceHits: hits,
            keyspaceMisses: misses,
            hitRatePct,
            redisVersion: srv.redis_version || null,
            uptimeDays: srv.uptime_in_days ? Number(srv.uptime_in_days) : null,
          },
        };
      } catch (err: any) {
        return {
          status: "degraded",
          latencyMs: health.pingMs !== null ? Math.round(health.pingMs) : null,
          summary: "Redis connected, but INFO metrics failed",
          data: {
            configured: true,
            connected: true,
            error: err?.message || "INFO command restricted",
          },
        };
      }
    },
    opts
  );
}

// ── 5. Cloudflare R2 Check (Safe Dedicated Probe File) ─────────────────────
export async function checkR2(
  opts?: { force?: boolean; runProbe?: boolean; checkedBy?: string }
) {
  return getCachedServiceCheck<Record<string, any>>(
    "r2",
    getCheckTtlSeconds("r2"),
    async () => {
      if (!isR2Configured()) {
        return {
          status: "not_configured",
          latencyMs: null,
          summary: "R2_* credentials are not set in server env",
          data: { configured: false },
        };
      }

      const t0 = performance.now();
      const config = getR2Config()!;
      const { client } = getR2Client();

      let objectCount = 0;
      let totalBytes = 0;
      let truncated = false;
      let continuationToken: string | undefined;

      try {
        for (let page = 0; page < 5; page++) {
          const listRes = await client.send(
            new ListObjectsV2Command({
              Bucket: config.bucketName,
              MaxKeys: 1000,
              ContinuationToken: continuationToken,
            })
          );
          for (const obj of listRes.Contents || []) {
            objectCount += 1;
            totalBytes += Number(obj.Size || 0);
          }
          if (!listRes.IsTruncated || !listRes.NextContinuationToken) {
            break;
          }
          if (page === 4) {
            truncated = true;
            break;
          }
          continuationToken = listRes.NextContinuationToken;
        }
      } catch (err: any) {
        await recordTechLog({
          level: "ERROR",
          category: "r2",
          message: "R2 ListObjectsV2 check failed",
          metadata: { error: err?.message || "Unknown R2 error" },
        });
        return {
          status: "down",
          latencyMs: Math.round(performance.now() - t0),
          summary: `R2 bucket read failed: ${err?.message || "error"}`,
          data: {
            configured: true,
            bucketName: config.bucketName,
            publicUrlConfigured: Boolean(config.publicUrl),
            error: err?.message || "ListObjectsV2 failed",
          },
        };
      }

      let probeResult: {
        ran: boolean;
        uploadOk?: boolean;
        readOk?: boolean;
        deleteOk?: boolean;
        publicReadStatus?: number | null;
        error?: string;
      } = { ran: false };

      if (opts?.runProbe) {
        const probeKey = `_tech/health-probe-${Date.now()}.txt`;
        const probePayload = `district19-r2-probe:${crypto.randomUUID()}`;
        probeResult = { ran: true };
        try {
          await client.send(
            new PutObjectCommand({
              Bucket: config.bucketName,
              Key: probeKey,
              Body: Buffer.from(probePayload, "utf8"),
              ContentType: "text/plain; charset=utf-8",
            })
          );
          probeResult.uploadOk = true;

          const getRes = await client.send(
            new GetObjectCommand({ Bucket: config.bucketName, Key: probeKey })
          );
          const readText = (await getRes.Body?.transformToString("utf8")) || "";
          probeResult.readOk = readText === probePayload;

          if (config.publicUrl) {
            const pubRes = await fetchWithTimeout(resolveR2PublicUrl(probeKey), {}, 4000).catch(
              () => null
            );
            probeResult.publicReadStatus = pubRes?.status ?? null;
          }

          await client.send(
            new DeleteObjectCommand({ Bucket: config.bucketName, Key: probeKey })
          );
          probeResult.deleteOk = true;
        } catch (err: any) {
          probeResult.error = err?.message || "Probe failed";
          await recordTechLog({
            level: "ERROR",
            category: "r2",
            message: "R2 active upload/read probe failed",
            metadata: { error: probeResult.error },
          });
        }
      }

      const latencyMs = Math.round(performance.now() - t0);
      const storageMb = Number((totalBytes / (1024 * 1024)).toFixed(2));
      const probeFailed = Boolean(probeResult.ran && (!probeResult.uploadOk || !probeResult.readOk || probeResult.error));

      return {
        status: probeFailed ? "down" : truncated ? "degraded" : "up",
        latencyMs,
        summary: `${objectCount}${truncated ? "+" : ""} objects · ${storageMb} MB${
          probeResult.ran ? ` · Probe ${probeFailed ? "FAILED" : "OK"}` : ""
        }`,
        data: {
          configured: true,
          bucketName: config.bucketName,
          publicUrl: config.publicUrl || null,
          objectCount,
          totalBytes,
          storageMb,
          truncated,
          probeResult,
        },
      };
    },
    opts
  );
}

// ── 6. Cashfree Gateway Safe Check (Zero Real Charges) ─────────────────────
export async function checkCashfree(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "cashfree",
    getCheckTtlSeconds("cashfree"),
    async () => {
      const envMode = getCashfreeEnv();
      const baseUrl = getCashfreeBaseUrl(envMode);
      const configured = isCashfreeConfigured();
      const cfg = getCashfreeConfig();

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);

      const [
        webhookEvents7d,
        webhookSigFailures7d,
        failedPayments7d,
        stalePendingOrders,
      ] = await Promise.all([
        prisma.webhookEvent.count({
          where: { createdAt: { gte: sevenDaysAgo } },
        }),
        prisma.techLogEntry.count({
          where: {
            category: "webhook",
            level: { in: ["SECURITY", "ERROR"] },
            createdAt: { gte: sevenDaysAgo },
          },
        }),
        prisma.payment.count({
          where: { status: "FAILED", createdAt: { gte: sevenDaysAgo } },
        }),
        prisma.order.findMany({
          where: {
            status: "PENDING",
            createdAt: { gte: sevenDaysAgo, lte: fifteenMinsAgo },
          },
          select: {
            id: true,
            orderNumber: true,
            total: true,
            createdAt: true,
            payment: { select: { status: true, paymentProvider: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
      ]);

      if (!configured || !cfg) {
        return {
          status: "not_configured",
          latencyMs: null,
          summary: "Cashfree client ID/secret not configured in server env",
          data: {
            configured: false,
            mode: envMode,
            baseUrl,
            webhookSecretSet: Boolean(process.env.CASHFREE_WEBHOOK_SECRET),
            webhookEvents7d,
            webhookSigFailures7d,
            failedPayments7d,
            unrecordedPaidOrders: [],
          },
        };
      }

      // Safe non-transactional probe: GET a nonexistent order ID. Never creates charges.
      const t0 = performance.now();
      let apiReachable = false;
      let credentialsValid = false;
      let apiHttpStatus: number | null = null;
      let apiError: string | null = null;

      try {
        const res = await fetchWithTimeout(
          `${baseUrl}/orders/__tech_probe_nonexistent__`,
          {
            method: "GET",
            headers: {
              "x-api-version": cfg.apiVersion,
              "x-client-id": cfg.clientId,
              "x-client-secret": cfg.clientSecret,
            },
          }
        );
        apiHttpStatus = res.status;
        if (res.status === 404 || res.status === 200 || res.status === 400) {
          apiReachable = true;
          credentialsValid = true;
        } else if (res.status === 401 || res.status === 403) {
          apiReachable = true;
          credentialsValid = false;
          apiError = "Cashfree rejected client credentials (401/403)";
        } else {
          apiReachable = res.status < 500;
          apiError = `Unexpected HTTP ${res.status}`;
        }
      } catch (err: any) {
        apiError = err?.message || "Cashfree endpoint unreachable";
      }

      // Reconcile up to 5 recent PENDING orders > 15m old against Cashfree without exposing customer PII
      const unrecordedPaidOrders: Array<{
        orderNumber: string;
        amount: number;
        createdAt: string;
        cashfreeStatus: string;
      }> = [];

      if (apiReachable && credentialsValid && stalePendingOrders.length > 0) {
        for (const ord of stalePendingOrders) {
          if (ord.payment?.status === "COMPLETED") {
            unrecordedPaidOrders.push({
              orderNumber: ord.orderNumber,
              amount: ord.total,
              createdAt: ord.createdAt.toISOString(),
              cashfreeStatus: "DB_PAYMENT_COMPLETED_ORDER_STILL_PENDING",
            });
            continue;
          }
          const cf = await fetchCashfreeOrder(ord.orderNumber).catch(() => null);
          if (cf && String(cf.order_status || "").toUpperCase() === "PAID") {
            unrecordedPaidOrders.push({
              orderNumber: ord.orderNumber,
              amount: ord.total,
              createdAt: ord.createdAt.toISOString(),
              cashfreeStatus: "PAID_ON_CASHFREE_NOT_RECORDED",
            });
          }
        }
      }

      const latencyMs = Math.round(performance.now() - t0);
      let status: ServiceStatus = "up";
      if (!apiReachable || !credentialsValid) status = "down";
      else if (unrecordedPaidOrders.length > 0 || webhookSigFailures7d > 0) status = "degraded";

      return {
        status,
        latencyMs,
        summary: `${envMode.toUpperCase()} mode · ${
          credentialsValid ? "API OK" : apiError || "Check credentials"
        } · ${unrecordedPaidOrders.length} mismatch(es)`,
        data: {
          configured: true,
          mode: envMode,
          baseUrl,
          webhookSecretExplicitlySet: Boolean(process.env.CASHFREE_WEBHOOK_SECRET?.trim()),
          apiReachable,
          credentialsValid,
          apiHttpStatus,
          apiError,
          webhookEvents7d,
          webhookSigFailures7d,
          failedPayments7d,
          unrecordedPaidOrders,
        },
      };
    },
    opts
  );
}

// ── Unified Overview Check Aggregator ──────────────────────────────────────
export async function getTechOverviewChecks(opts?: {
  force?: boolean;
  checkedBy?: string;
}) {
  const [database, vercel, domain, redis, r2, cashfree, openIncidents] = await Promise.all([
    checkDatabase(opts),
    checkVercel(opts),
    checkDomain(opts),
    checkRedis(opts),
    checkR2(opts),
    checkCashfree(opts),
    prisma.techIncident.findMany({
      where: { status: { in: ["OPEN", "ACKNOWLEDGED"] } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const services: Array<CheckEnvelope<any> & { label: string; href: string }> = [
    { ...database, label: "PostgreSQL (Supabase)", href: "/tech/health" },
    { ...vercel, label: "Vercel Hosting", href: "/tech/vercel" },
    { ...domain, label: "Domain & SSL", href: "/tech/domain" },
    { ...redis, label: "Redis Cache", href: "/tech/redis" },
    { ...r2, label: "Cloudflare R2", href: "/tech/r2" },
    { ...cashfree, label: "Cashfree Payments", href: "/tech/cashfree" },
  ];

  const liveDeploy = Array.isArray(vercel.data?.deployments)
    ? vercel.data.deployments[0] || null
    : null;

  return {
    appVersion: process.env.npm_package_version || "1.0.0",
    nodeVersion: process.version,
    environment: process.env.NODE_ENV || "development",
    liveCommitSha:
      process.env.VERCEL_GIT_COMMIT_SHA || liveDeploy?.commitSha || null,
    lastDeployment: liveDeploy,
    openAlertsCount: openIncidents.length,
    openAlerts: openIncidents.map((inc) => ({
      id: inc.id,
      service: inc.service,
      severity: inc.severity,
      status: inc.status,
      title: inc.title,
      createdAt: inc.createdAt.toISOString(),
    })),
    services,
  };
}
