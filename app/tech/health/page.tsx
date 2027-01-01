"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminPageHeader, AdminCard, AdminStatCard, AdminBadge, adminThClass, adminTdClass } from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge, formatTechTimestamp } from "@/components/tech/TechServiceShared";

export default function TechHealthPage() {
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const r = await fetch("/api/tech/health", {
        method: force ? "POST" : "GET",
        headers: force ? { "Content-Type": "application/json", "x-district19-client": "admin" } : undefined,
        cache: "no-store",
      });
      const json = await r.json().catch(() => null);
      if (r.ok && json?.check) setRes(json);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const check = res?.check;
  const d = check?.data || {};
  const uptime = d.uptime || {};
  const jobs: Array<any> = d.backgroundJobs || [];
  const errors: Array<any> = d.recentErrors || [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Health & Network"
        subtitle="Uptime telemetry, response time, database health, migrations, background jobs, and error rate"
        actions={check ? <TechStatusBadge status={check.status} /> : undefined}
      />

      <TechCheckMetaBar
        checkedAt={check?.checkedAt}
        cached={check?.cached}
        latencyMs={check?.latencyMs}
        viewerRole={res?.viewerRole}
        refreshing={refreshing}
        onRefresh={() => void load(true)}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label="External uptime (7d)"
          value={
            loading
              ? "Loading..."
              : typeof uptime.uptimePct === "number"
                ? `${uptime.uptimePct}%`
                : "Pending probes"
          }
          hint={`${uptime.upCount ?? 0} up · ${uptime.downCount ?? 0} down`}
        />
        <AdminStatCard
          label="DB latency"
          value={loading ? "Loading..." : typeof d.database?.latencyMs === "number" ? `${d.database.latencyMs} ms` : "—"}
          hint={d.database?.data?.poolerMode || "PostgreSQL"}
        />
        <AdminStatCard
          label="Error events (24h)"
          value={loading ? "Loading..." : d.errors24h ?? 0}
          hint={`${d.warnings24h ?? 0} warnings`}
        />
        <AdminStatCard
          label="Active sessions"
          value={loading ? "Loading..." : (d.activeStoreSessions ?? 0) + (d.activeTechSessions ?? 0)}
          hint={`${d.activeStoreSessions ?? 0} store · ${d.activeTechSessions ?? 0} /tech`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminCard title="Background jobs & cron checks" noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Job</th>
                  <th className={adminThClass}>Endpoint</th>
                  <th className={`${adminThClass} text-right`}>Last run</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.name} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={adminTdClass}>
                      <div className="font-medium text-xs">{j.name}</div>
                      <div className="text-[11px] text-[var(--admin-text-subtle)]">{j.lastStatus}</div>
                    </td>
                    <td className={`${adminTdClass} font-mono text-xs text-[var(--admin-text-muted)]`}>
                      {j.endpoint}
                    </td>
                    <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                      {j.lastRunAt ? formatTechTimestamp(j.lastRunAt) : "Not recorded"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>

        <AdminCard title="Migrations & recent warnings/errors" noPadding>
          <div className="p-4 border-b border-[var(--admin-border)] text-xs text-[var(--admin-text-muted)]">
            Latest applied migration:{" "}
            <strong className="text-[var(--admin-text)]">
              {d.migrations?.latest?.name || "Unknown"}
            </strong>{" "}
            {d.migrations?.latest?.finishedAt
              ? `(${formatTechTimestamp(d.migrations.latest.finishedAt)})`
              : ""}
          </div>
          {errors.length === 0 ? (
            <div className="p-6 text-sm text-[var(--admin-text-muted)]">
              No errors or warnings recorded in the last 24 hours.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className={adminThClass}>Level</th>
                    <th className={adminThClass}>Message</th>
                    <th className={`${adminThClass} text-right`}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {errors.map((e, idx) => (
                    <tr key={idx} className="hover:bg-[var(--admin-surface-2)]">
                      <td className={adminTdClass}>
                        <AdminBadge tone={e.level === "ERROR" ? "danger" : "warning"}>
                          {e.level}
                        </AdminBadge>
                      </td>
                      <td className={`${adminTdClass} text-xs`}>
                        <span className="uppercase text-[10px] text-[var(--admin-text-subtle)] mr-1.5">
                          [{e.category}]
                        </span>
                        {e.message}
                      </td>
                      <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                        {formatTechTimestamp(e.at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
