import prisma from "@/lib/db/prisma";
import siteConfig from "@/config/site";
import { isSmtpConfigured, sendTransactionalEmail } from "@/lib/email/mailer";
import { maskEmail, recordTechLog } from "@/lib/tech/logs";
import {
  checkCashfree,
  checkDatabase,
  checkDomain,
  checkR2,
  checkRedis,
} from "@/lib/tech/services";

export function resolveAlertRecipientEmail(): string {
  return (
    process.env.ALERT_EMAIL_TO?.trim() ||
    process.env.SMTP_USER?.trim() ||
    siteConfig.contact.email
  );
}

export async function getAlertChannelStatus() {
  const emailConfigured = await isSmtpConfigured().catch(() => false);
  const recipient = resolveAlertRecipientEmail();
  const telegramConfigured = Boolean(
    process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()
  );
  return {
    emailConfigured,
    alertRecipientMasked: maskEmail(recipient),
    telegramConfigured,
    externalUptimeConfigured: Boolean(
      process.env.TECH_UPTIME_WEBHOOK_SECRET?.trim() || process.env.CRON_SECRET?.trim()
    ),
  };
}

export async function dispatchAlertNotifications(params: {
  title: string;
  service: string;
  severity: string;
  message: string;
}): Promise<string[]> {
  const channels: string[] = [];

  const emailReady = await isSmtpConfigured().catch(() => false);
  if (emailReady) {
    const to = resolveAlertRecipientEmail();
    const res = await sendTransactionalEmail({
      to,
      subject: `[District19 Tech · ${params.severity}] ${params.title}`,
      html: `
        <div style="font-family:system-ui,sans-serif;background:#0a0a0a;color:#f5f5f5;padding:24px;border-radius:8px;border:1px solid #2a2a2a">
          <div style="font-size:12px;color:#fbbf24;font-weight:700;text-transform:uppercase;letter-spacing:1px">
            District19 Developer Monitor · ${params.service}
          </div>
          <h2 style="margin:8px 0 12px;color:#ffffff;font-size:18px">${params.title}</h2>
          <p style="margin:0 0 16px;color:#d4d4d4;font-size:14px;line-height:1.5">${params.message}</p>
          <div style="font-size:12px;color:#a3a3a3">Severity: ${params.severity} · Timestamp: ${new Date().toISOString()}</div>
        </div>
      `,
      text: `[District19 Tech · ${params.severity}] ${params.service}: ${params.title}\n${params.message}`,
    });
    if (res.sent) channels.push("email");
  }

  // Optional Telegram if configured later
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (botToken && chatId) {
    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: `[District19 ${params.severity}] ${params.service}: ${params.title}\n${params.message}`,
        }),
      });
      if (tgRes.ok) channels.push("telegram");
    } catch {
      // non-fatal
    }
  }

  return channels;
}

export async function openOrDeduplicateIncident(params: {
  fingerprint: string;
  service: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  title: string;
  message: string;
  source?: string;
  details?: Record<string, unknown>;
}) {
  const existing = await prisma.techIncident.findFirst({
    where: {
      fingerprint: params.fingerprint,
      status: { in: ["OPEN", "ACKNOWLEDGED"] },
    },
  });

  if (existing) {
    return { created: false, incident: existing };
  }

  const notifiedChannels = await dispatchAlertNotifications({
    title: params.title,
    service: params.service,
    severity: params.severity,
    message: params.message,
  });

  const incident = await prisma.techIncident.create({
    data: {
      fingerprint: params.fingerprint,
      service: params.service,
      severity: params.severity,
      status: "OPEN",
      title: params.title.slice(0, 200),
      message: params.message.slice(0, 600),
      source: params.source || "internal",
      detailsJson: params.details ? JSON.stringify(params.details).slice(0, 2000) : null,
      notifiedChannels: notifiedChannels.join(",") || null,
    },
  });

  await recordTechLog({
    level: params.severity === "CRITICAL" ? "ERROR" : "WARN",
    category: "system",
    message: `Opened incident: ${params.title}`,
    metadata: {
      incidentId: incident.id,
      service: params.service,
      channels: notifiedChannels,
    },
  });

  return { created: true, incident };
}

export async function resolveIncidentsByFingerprint(
  fingerprint: string,
  resolvedBy = "auto-recovery"
) {
  const openOnes = await prisma.techIncident.findMany({
    where: {
      fingerprint,
      status: { in: ["OPEN", "ACKNOWLEDGED"] },
    },
  });

  if (openOnes.length === 0) return 0;

  const now = new Date();
  await prisma.techIncident.updateMany({
    where: { id: { in: openOnes.map((i) => i.id) } },
    data: {
      status: "RESOLVED",
      resolvedBy,
      resolvedAt: now,
    },
  });

  await dispatchAlertNotifications({
    title: `Recovered: ${openOnes[0].title}`,
    service: openOnes[0].service,
    severity: "INFO",
    message: `Issue automatically resolved at ${now.toISOString()} (${resolvedBy}).`,
  });

  return openOnes.length;
}

export async function evaluateProbesAndAlert(checkedBy?: string) {
  const [db, domain, redis, r2, cashfree] = await Promise.all([
    checkDatabase({ force: true, checkedBy }),
    checkDomain({ force: true, checkedBy }),
    checkRedis({ force: true, checkedBy }),
    checkR2({ force: true, checkedBy }),
    checkCashfree({ force: true, checkedBy }),
  ]);

  const opened: string[] = [];
  const resolved: string[] = [];

  const handleState = async (
    fingerprint: string,
    isBad: boolean,
    opts: {
      service: string;
      severity: "CRITICAL" | "WARNING";
      title: string;
      message: string;
    }
  ) => {
    if (isBad) {
      const res = await openOrDeduplicateIncident({ fingerprint, ...opts });
      if (res.created) opened.push(opts.title);
    } else {
      const count = await resolveIncidentsByFingerprint(fingerprint, "auto-probe");
      if (count > 0) resolved.push(opts.title);
    }
  };

  await handleState("db:down", db.status === "down", {
    service: "database",
    severity: "CRITICAL",
    title: "PostgreSQL database unreachable",
    message: db.summary,
  });

  const warnings: Array<any> = domain.data?.expiryWarnings || [];
  const urgentSsl = warnings.find((w) => w.target === "SSL Certificate");
  await handleState("ssl:expiry", Boolean(urgentSsl), {
    service: "domain",
    severity: urgentSsl?.tier === "7d" || urgentSsl?.tier === "expired" ? "CRITICAL" : "WARNING",
    title: urgentSsl
      ? `SSL certificate expires in ${urgentSsl.days} day(s)`
      : "SSL certificate renewal threshold",
    message: domain.summary,
  });

  const urgentDomain = warnings.find((w) => w.target === "Domain Registration");
  await handleState("domain:expiry", Boolean(urgentDomain), {
    service: "domain",
    severity:
      urgentDomain?.tier === "7d" || urgentDomain?.tier === "expired" ? "CRITICAL" : "WARNING",
    title: urgentDomain
      ? `Domain registration expires in ${urgentDomain.days} day(s)`
      : "Domain registration renewal threshold",
    message: domain.summary,
  });

  await handleState("redis:down", redis.status === "down", {
    service: "redis",
    severity: "WARNING",
    title: "Redis cache server unreachable",
    message: redis.summary,
  });

  await handleState("r2:down", r2.status === "down", {
    service: "r2",
    severity: "CRITICAL",
    title: "Cloudflare R2 storage failure",
    message: r2.summary,
  });

  await handleState("cashfree:down", cashfree.status === "down", {
    service: "cashfree",
    severity: "CRITICAL",
    title: "Cashfree payment gateway unreachable or unauthorized",
    message: cashfree.summary,
  });

  const mismatches = Array.isArray(cashfree.data?.unrecordedPaidOrders)
    ? cashfree.data.unrecordedPaidOrders.length
    : 0;
  await handleState("cashfree:mismatch", mismatches > 0, {
    service: "cashfree",
    severity: "CRITICAL",
    title: `${mismatches} paid Cashfree order(s) pending in database`,
    message: cashfree.summary,
  });

  return { evaluatedAt: new Date().toISOString(), opened, resolved };
}
