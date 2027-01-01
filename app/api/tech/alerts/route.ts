import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireTechRole } from "@/lib/tech/auth";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import {
  dispatchAlertNotifications,
  evaluateProbesAndAlert,
  getAlertChannelStatus,
} from "@/lib/tech/alerts";
import { recordTechLog } from "@/lib/tech/logs";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(req: Request) {
  const auth = await requireTechRole("VIEWER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  if (searchParams.get("summary") === "1") {
    const openCount = await prisma.techIncident.count({
      where: { status: { in: ["OPEN", "ACKNOWLEDGED"] } },
    });
    return NextResponse.json({ ok: true, openCount }, { headers: NO_STORE });
  }

  const statusFilter = (searchParams.get("status") || "ALL").toUpperCase();
  const where =
    statusFilter === "OPEN" || statusFilter === "ACKNOWLEDGED" || statusFilter === "RESOLVED"
      ? { status: statusFilter }
      : {};

  const [incidents, openCount, ackCount, resolvedCount, channels, lastUptime] = await Promise.all([
    prisma.techIncident.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.techIncident.count({ where: { status: "OPEN" } }),
    prisma.techIncident.count({ where: { status: "ACKNOWLEDGED" } }),
    prisma.techIncident.count({ where: { status: "RESOLVED" } }),
    getAlertChannelStatus(),
    prisma.techLogEntry.findFirst({
      where: { category: "uptime" },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json(
    {
      ok: true,
      viewerRole: auth.user.role,
      counts: { open: openCount, acknowledged: ackCount, resolved: resolvedCount },
      channels,
      lastExternalUptime: lastUptime
        ? {
            level: lastUptime.level,
            message: lastUptime.message,
            at: lastUptime.createdAt.toISOString(),
          }
        : null,
      incidents: incidents.map((i) => ({
        id: i.id,
        service: i.service,
        severity: i.severity,
        status: i.status,
        title: i.title,
        message: i.message,
        source: i.source,
        notifiedChannels: i.notifiedChannels,
        acknowledgedBy: i.acknowledgedBy,
        acknowledgedAt: i.acknowledgedAt?.toISOString() || null,
        resolvedBy: i.resolvedBy,
        resolvedAt: i.resolvedAt?.toISOString() || null,
        createdAt: i.createdAt.toISOString(),
      })),
    },
    { headers: NO_STORE }
  );
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireTechRole("DEVELOPER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || "").toLowerCase();

  if (action === "acknowledge" || action === "resolve") {
    const id = String(body?.id || "").trim();
    if (!id) {
      return NextResponse.json({ message: "Incident ID is required." }, { status: 400, headers: NO_STORE });
    }
    const existing = await prisma.techIncident.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ message: "Incident not found." }, { status: 404, headers: NO_STORE });
    }

    const now = new Date();
    const updated = await prisma.techIncident.update({
      where: { id },
      data:
        action === "acknowledge"
          ? {
              status: "ACKNOWLEDGED",
              acknowledgedBy: auth.user.email,
              acknowledgedAt: now,
            }
          : {
              status: "RESOLVED",
              resolvedBy: auth.user.email,
              resolvedAt: now,
            },
    });

    await recordTechLog({
      level: "INFO",
      category: "system",
      actorEmail: auth.user.email,
      message: `Incident ${action}d: ${existing.title}`,
      metadata: { incidentId: id, action },
    });

    return NextResponse.json({ ok: true, incident: updated }, { headers: NO_STORE });
  }

  if (action === "evaluate") {
    const limit = await checkEndpointRateLimit(`tech-alert-eval:${auth.user.id}`, 8, 5);
    if (!limit.allowed) {
      return NextResponse.json(
        { message: `Rate limit reached. Retry in ${limit.retryAfterSeconds}s.` },
        { status: 429, headers: NO_STORE }
      );
    }
    const summary = await evaluateProbesAndAlert(auth.user.email);
    return NextResponse.json({ ok: true, ...summary }, { headers: NO_STORE });
  }

  if (action === "test_email") {
    const limit = await checkEndpointRateLimit(`tech-alert-test:${auth.user.id}`, 5, 10);
    if (!limit.allowed) {
      return NextResponse.json(
        { message: `Rate limit reached. Retry in ${limit.retryAfterSeconds}s.` },
        { status: 429, headers: NO_STORE }
      );
    }
    const sent = await dispatchAlertNotifications({
      title: "Test Email Alert from /tech Console",
      service: "alerts",
      severity: "INFO",
      message: `Verified alert delivery triggered by ${auth.user.email}.`,
    });
    return NextResponse.json(
      {
        ok: sent.includes("email"),
        channels: sent,
        message: sent.includes("email")
          ? "Test alert email dispatched."
          : "SMTP is not configured on this server; cannot deliver test email.",
      },
      { status: sent.includes("email") ? 200 : 400, headers: NO_STORE }
    );
  }

  return NextResponse.json({ message: "Unsupported action." }, { status: 400, headers: NO_STORE });
}
