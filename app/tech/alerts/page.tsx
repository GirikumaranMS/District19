"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Mail, Play, RefreshCw } from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminStatCard,
  AdminButton,
  AdminBadge,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";
import { formatTechTimestamp } from "@/components/tech/TechServiceShared";

export default function TechAlertsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "ACKNOWLEDGED" | "RESOLVED">("ALL");
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/tech/alerts?status=${statusFilter}`, { cache: "no-store" });
      const json = await r.json().catch(() => null);
      if (r.ok && json?.ok) setData(json);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (payload: Record<string, unknown>, busyKey: string) => {
    setBusyAction(busyKey);
    setFeedbackMsg(null);
    try {
      const r = await fetch("/api/tech/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify(payload),
      });
      const json = await r.json().catch(() => ({}));
      if (!r.ok) {
        setFeedbackMsg({ type: "err", text: json?.message || "Action failed." });
      } else {
        setFeedbackMsg({
          type: "ok",
          text:
            json?.message ||
            (payload.action === "evaluate"
              ? `Evaluated live probes · ${json?.opened?.length || 0} opened, ${json?.resolved?.length || 0} resolved`
              : `Incident updated`),
        });
        await load();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const isDeveloper = data?.viewerRole === "DEVELOPER";
  const incidents: Array<any> = data?.incidents || [];
  const counts = data?.counts || { open: 0, acknowledged: 0, resolved: 0 };
  const channels = data?.channels || {};

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Alerts & External Uptime"
        subtitle="Incident lifecycle, Email alert notifications, and GitHub Actions external uptime monitor"
        actions={
          isDeveloper ? (
            <>
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                isLoading={busyAction === "test_email"}
                onClick={() => void runAction({ action: "test_email" }, "test_email")}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Send test email</span>
              </AdminButton>
              <AdminButton
                type="button"
                variant="primary"
                size="sm"
                isLoading={busyAction === "evaluate"}
                onClick={() => void runAction({ action: "evaluate" }, "evaluate")}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Evaluate thresholds</span>
              </AdminButton>
            </>
          ) : (
            <AdminButton type="button" variant="secondary" size="sm" onClick={() => void load()}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </AdminButton>
          )
        }
      />

      {feedbackMsg && (
        <div
          className={`rounded-[10px] border px-4 py-3 text-xs ${
            feedbackMsg.type === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              : "border-red-500/40 bg-red-500/10 text-red-400"
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard label="Open alerts" value={loading ? "Loading..." : counts.open} hint="Needs attention" />
        <AdminStatCard
          label="Acknowledged"
          value={loading ? "Loading..." : counts.acknowledged}
          hint="In progress"
        />
        <AdminStatCard
          label="Email channel"
          value={loading ? "Loading..." : channels.emailConfigured ? "Configured" : "Unconfigured"}
          hint={`Recipient: ${channels.alertRecipientMasked || "SMTP_USER"}`}
        />
        <AdminStatCard
          label="External uptime (GH)"
          value={loading ? "Loading..." : data?.lastExternalUptime?.level === "INFO" ? "Healthy" : data?.lastExternalUptime ? "Alerting" : "Pending"}
          hint={
            data?.lastExternalUptime?.at
              ? formatTechTimestamp(data.lastExternalUptime.at)
              : ".github/workflows/uptime.yml (every 15m)"
          }
        />
      </div>

      <AdminCard title="GitHub Actions External Uptime Configuration">
        <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
          External uptime runs from <code className="text-[var(--admin-text)]">.github/workflows/uptime.yml</code> every 15 minutes against{" "}
          <code className="text-[var(--admin-text)]">https://district19.in/api/health</code>. When the site is unreachable or returns non-200, GitHub Actions sends an alert email directly via{" "}
          <code className="text-[var(--admin-text)]">SMTP_HOST</code> / <code className="text-[var(--admin-text)]">SMTP_USER</code> / <code className="text-[var(--admin-text)]">SMTP_PASS</code> /{" "}
          <code className="text-[var(--admin-text)]">ALERT_EMAIL_TO</code> repository secrets (even if the server is offline) and reports telemetry to{" "}
          <code className="text-[var(--admin-text)]">/api/tech/uptime-ping</code> using{" "}
          <code className="text-[var(--admin-text)]">TECH_UPTIME_WEBHOOK_SECRET</code>.
        </p>
      </AdminCard>

      <AdminCard
        title={`Incident history (${incidents.length})`}
        noPadding
        actions={
          <div className="inline-flex rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-0.5 text-xs">
            {(["ALL", "OPEN", "ACKNOWLEDGED", "RESOLVED"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-[6px] ${
                  statusFilter === st
                    ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] font-medium"
                    : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        }
      >
        {incidents.length === 0 ? (
          <div className="p-6 text-sm text-[var(--admin-text-muted)]">No incidents match this filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Incident</th>
                  <th className={adminThClass}>Severity</th>
                  <th className={adminThClass}>Status</th>
                  <th className={adminThClass}>Source</th>
                  <th className={adminThClass}>Detected</th>
                  <th className={`${adminThClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((inc) => (
                  <tr key={inc.id} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={adminTdClass}>
                      <div className="font-medium text-xs text-[var(--admin-text)]">{inc.title}</div>
                      <div className="text-[11px] text-[var(--admin-text-muted)]">{inc.message}</div>
                    </td>
                    <td className={adminTdClass}>
                      <AdminBadge
                        tone={
                          inc.severity === "CRITICAL"
                            ? "danger"
                            : inc.severity === "WARNING"
                              ? "warning"
                              : "info"
                        }
                      >
                        {inc.severity}
                      </AdminBadge>
                    </td>
                    <td className={adminTdClass}>
                      <AdminBadge
                        tone={
                          inc.status === "RESOLVED"
                            ? "success"
                            : inc.status === "ACKNOWLEDGED"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {inc.status}
                      </AdminBadge>
                    </td>
                    <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)]`}>
                      {inc.service} ({inc.source})
                    </td>
                    <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)]`}>
                      {formatTechTimestamp(inc.createdAt)}
                    </td>
                    <td className={`${adminTdClass} text-right`}>
                      {isDeveloper && inc.status !== "RESOLVED" ? (
                        <div className="inline-flex items-center gap-1.5">
                          {inc.status === "OPEN" && (
                            <AdminButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              isLoading={busyAction === `ack-${inc.id}`}
                              onClick={() =>
                                void runAction({ action: "acknowledge", id: inc.id }, `ack-${inc.id}`)
                              }
                            >
                              Acknowledge
                            </AdminButton>
                          )}
                          <AdminButton
                            type="button"
                            variant="primary"
                            size="sm"
                            isLoading={busyAction === `res-${inc.id}`}
                            onClick={() =>
                              void runAction({ action: "resolve", id: inc.id }, `res-${inc.id}`)
                            }
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Resolve</span>
                          </AdminButton>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--admin-text-subtle)]">
                          {inc.resolvedBy ? `Resolved by ${inc.resolvedBy}` : "Read-only"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
