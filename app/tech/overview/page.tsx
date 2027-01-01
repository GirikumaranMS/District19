"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, RefreshCw } from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminStatCard,
  AdminButton,
  AdminBadge,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";
import {
  TechStatusBadge,
  formatTechTimestamp,
} from "@/components/tech/TechServiceShared";

export default function TechOverviewPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async (force = false) => {
    setError(null);
    if (force) setRefreshing(true);
    try {
      const res = await fetch("/api/tech/overview", {
        method: force ? "POST" : "GET",
        headers: force
          ? { "Content-Type": "application/json", "x-district19-client": "admin" }
          : undefined,
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.message || `Failed (${res.status})`);
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed loading monitoring overview");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  const services: Array<any> = data?.services || [];
  const upCount = services.filter((s) => s.status === "up").length;
  const degradedOrDown = services.filter((s) => s.status === "degraded" || s.status === "down").length;
  const isDeveloper = data?.viewerRole === "DEVELOPER";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Overview"
        subtitle="Real-time infrastructure status, live build version, and active alerts"
        actions={
          isDeveloper ? (
            <AdminButton
              type="button"
              variant="primary"
              size="sm"
              isLoading={refreshing}
              onClick={() => void loadOverview(true)}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Run live check</span>
            </AdminButton>
          ) : undefined
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-500/40 bg-red-500/10 px-5 py-4 flex items-center justify-between gap-3 text-sm text-red-400"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <AdminButton type="button" variant="secondary" size="sm" onClick={() => void loadOverview(false)}>
            Retry
          </AdminButton>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label="Services healthy"
          value={loading ? "Loading..." : `${upCount} / ${services.length}`}
          hint={`${degradedOrDown} degraded or down`}
        />
        <AdminStatCard
          label="Open alerts"
          value={loading ? "Loading..." : data?.openAlertsCount ?? 0}
          hint="Unresolved incidents"
        />
        <AdminStatCard
          label="Live version"
          value={loading ? "Loading..." : `v${data?.appVersion || "1.0.0"}`}
          hint={`Node ${data?.nodeVersion || ""} · ${data?.liveCommitSha ? String(data.liveCommitSha).slice(0, 7) : "local"}`}
        />
        <AdminStatCard
          label="Last deployment"
          value={loading ? "Loading..." : data?.lastDeployment?.state || "Local / Unlinked"}
          hint={
            data?.lastDeployment?.createdAt
              ? formatTechTimestamp(data.lastDeployment.createdAt)
              : "Link VERCEL_TOKEN for live deploy history"
          }
        />
      </div>

      <AdminCard title="Service matrix" subtitle="Every status shows the real result and exact timestamp of the latest probe">
        {loading ? (
          <p className="text-sm text-[var(--admin-text-muted)]">Checking infrastructure status...</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {services.map((svc) => (
              <Link
                key={svc.serviceKey}
                href={svc.href}
                className="rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] hover:border-[var(--admin-accent)] p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[var(--admin-text)]">{svc.label}</div>
                    <div className="text-xs text-[var(--admin-text-muted)] mt-1">{svc.summary}</div>
                  </div>
                  <TechStatusBadge status={svc.status} />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--admin-text-subtle)] pt-2 border-t border-[var(--admin-border)]">
                  <span>
                    {formatTechTimestamp(svc.checkedAt)}
                    {typeof svc.latencyMs === "number" ? ` · ${svc.latencyMs} ms` : ""}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[var(--admin-accent-text)] font-medium">
                    Details <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </AdminCard>

      <AdminCard
        title="Open alerts"
        noPadding
        actions={
          <Link href="/tech/alerts" className="text-xs font-medium text-[var(--admin-accent-text)] hover:underline">
            Manage alerts
          </Link>
        }
      >
        {(data?.openAlerts || []).length === 0 ? (
          <div className="p-6 text-sm text-[var(--admin-text-muted)]">No open incidents right now.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Service</th>
                  <th className={adminThClass}>Severity</th>
                  <th className={adminThClass}>Status</th>
                  <th className={adminThClass}>Title</th>
                  <th className={`${adminThClass} text-right`}>Detected</th>
                </tr>
              </thead>
              <tbody>
                {data.openAlerts.map((a: any) => (
                  <tr key={a.id} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={`${adminTdClass} uppercase text-xs font-medium`}>{a.service}</td>
                    <td className={adminTdClass}>
                      <AdminBadge tone={a.severity === "CRITICAL" ? "danger" : "warning"}>
                        {a.severity}
                      </AdminBadge>
                    </td>
                    <td className={adminTdClass}>{a.status}</td>
                    <td className={`${adminTdClass} font-medium`}>{a.title}</td>
                    <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                      {formatTechTimestamp(a.createdAt)}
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
