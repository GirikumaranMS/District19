import crypto from "crypto";
import { NextResponse } from "next/server";
import { openOrDeduplicateIncident, resolveIncidentsByFingerprint } from "@/lib/tech/alerts";
import { recordTechLog } from "@/lib/tech/logs";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ message: "Use POST with x-uptime-secret" }, { status: 405 });
}

export async function POST(req: Request) {
  const configuredSecret =
    process.env.TECH_UPTIME_WEBHOOK_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!configuredSecret || configuredSecret.length < 16) {
    return NextResponse.json(
      { ok: false, message: "Uptime webhook secret not configured." },
      { status: 503 }
    );
  }

  const provided =
    req.headers.get("x-uptime-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";

  const expectedBuf = Buffer.from(configuredSecret, "utf8");
  const actualBuf = Buffer.from(provided, "utf8");
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return NextResponse.json({ ok: false, message: "Unauthorized uptime ping." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const status = String(body?.status || "up").toLowerCase() === "down" ? "down" : "up";
  const httpStatus = Number(body?.httpStatus || 200);
  const latencyMs = Number(body?.latencyMs || 0);
  const source = String(body?.source || "github-actions");

  await recordTechLog({
    level: status === "up" ? "INFO" : "ERROR",
    category: "uptime",
    message: `External uptime probe (${source}): ${status.toUpperCase()} · HTTP ${httpStatus} (${latencyMs} ms)`,
    metadata: { status, httpStatus, latencyMs, source },
  });

  if (status === "down") {
    await openOrDeduplicateIncident({
      fingerprint: "external:uptime",
      service: "uptime",
      severity: "CRITICAL",
      title: `External uptime check failed (HTTP ${httpStatus || "TIMEOUT"})`,
      message: `GitHub Actions uptime monitor reported site unreachable or unhealthy from external runner.`,
      source: "external_uptime",
      details: { httpStatus, latencyMs, source },
    });
  } else {
    await resolveIncidentsByFingerprint("external:uptime", source);
  }

  return NextResponse.json({ ok: true, recordedStatus: status });
}
