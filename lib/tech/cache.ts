import prisma from "@/lib/db/prisma";

export type ServiceStatus = "up" | "degraded" | "down" | "not_configured";

export interface CheckEnvelope<T = Record<string, unknown>> {
  serviceKey: string;
  status: ServiceStatus;
  latencyMs: number | null;
  summary: string;
  checkedAt: string;
  cached: boolean;
  data: T;
}

export interface ServiceRunResult<T = Record<string, unknown>> {
  status: ServiceStatus;
  latencyMs: number | null;
  summary: string;
  data: T;
}

export async function getCachedServiceCheck<T = Record<string, unknown>>(
  serviceKey: string,
  ttlSeconds: number,
  runner: () => Promise<ServiceRunResult<T>>,
  options: { force?: boolean; checkedBy?: string } = {}
): Promise<CheckEnvelope<T>> {
  const now = new Date();

  if (!options.force) {
    try {
      const existing = await prisma.techCheckSnapshot.findUnique({
        where: { serviceKey },
      });
      if (existing && existing.expiresAt > now) {
        return {
          serviceKey,
          status: existing.status as ServiceStatus,
          latencyMs: existing.latencyMs,
          summary: existing.summary || "",
          checkedAt: existing.checkedAt.toISOString(),
          cached: true,
          data: JSON.parse(existing.payloadJson) as T,
        };
      }
    } catch {
      // fall through to live run
    }
  }

  const result = await runner();
  const checkedAt = new Date();
  const expiresAt = new Date(checkedAt.getTime() + ttlSeconds * 1000);

  try {
    await prisma.techCheckSnapshot.upsert({
      where: { serviceKey },
      update: {
        status: result.status,
        latencyMs: result.latencyMs,
        summary: result.summary.slice(0, 400),
        payloadJson: JSON.stringify(result.data),
        checkedAt,
        expiresAt,
        checkedBy: options.checkedBy || "system",
      },
      create: {
        serviceKey,
        status: result.status,
        latencyMs: result.latencyMs,
        summary: result.summary.slice(0, 400),
        payloadJson: JSON.stringify(result.data),
        checkedAt,
        expiresAt,
        checkedBy: options.checkedBy || "system",
      },
    });
  } catch (err) {
    console.error(`[tech/cache] Snapshot save failed for ${serviceKey}:`, err);
  }

  return {
    serviceKey,
    status: result.status,
    latencyMs: result.latencyMs,
    summary: result.summary,
    checkedAt: checkedAt.toISOString(),
    cached: false,
    data: result.data,
  };
}
