"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminPageHeader, AdminCard, AdminStatCard, AdminBadge, adminThClass, adminTdClass } from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge, formatTechTimestamp } from "@/components/tech/TechServiceShared";

export default function TechVercelPage() {
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const r = await fetch("/api/tech/services/vercel", {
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
  const deployments: Array<any> = d.deployments || [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Vercel Hosting"
        subtitle="Deployment history, build duration, build errors, and plan limit notes (read-only)"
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

      {!loading && d.configured === false && (
        <AdminCard title="Token configuration required">
          <p className="text-sm text-[var(--admin-text-muted)]">
            Vercel API monitoring is not configured. Add read-only{" "}
            <code className="text-[var(--admin-text)]">VERCEL_TOKEN</code> and{" "}
            <code className="text-[var(--admin-text)]">VERCEL_PROJECT_ID</code> to server environment variables.
          </p>
        </AdminCard>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label="Latest deployment"
          value={loading ? "Loading..." : deployments[0]?.state || "Unlinked"}
          hint={deployments[0]?.target || d.runtimeEnv?.vercelEnv || "local"}
        />
        <AdminStatCard
          label="Recent builds"
          value={loading ? "Loading..." : deployments.length}
          hint={`${d.buildErrorsCount ?? 0} failed in last 15`}
        />
        <AdminStatCard
          label="Last build duration"
          value={
            loading
              ? "Loading..."
              : deployments[0]?.buildDurationSec !== null && deployments[0]?.buildDurationSec !== undefined
                ? `${deployments[0].buildDurationSec}s`
                : "N/A"
          }
          hint={d.framework ? `Framework: ${d.framework}` : "Next.js"}
        />
        <AdminStatCard
          label="Runtime region"
          value={loading ? "Loading..." : d.runtimeEnv?.region || "Serverless"}
          hint={d.runtimeEnv?.commitSha ? `SHA ${String(d.runtimeEnv.commitSha).slice(0, 7)}` : "No commit SHA env"}
        />
      </div>

      {d.planUsageNote && (
        <AdminCard title="Plan limits & function logs note">
          <p className="text-xs text-[var(--admin-text-muted)]">{d.planUsageNote}</p>
        </AdminCard>
      )}

      <AdminCard title="Recent deployments" noPadding>
        {deployments.length === 0 ? (
          <div className="p-6 text-sm text-[var(--admin-text-muted)]">
            {d.error || "No deployments returned from Vercel API."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Target</th>
                  <th className={adminThClass}>State</th>
                  <th className={adminThClass}>Commit / Author</th>
                  <th className={adminThClass}>Build Time</th>
                  <th className={adminThClass}>Error</th>
                  <th className={`${adminThClass} text-right`}>Created</th>
                </tr>
              </thead>
              <tbody>
                {deployments.map((dep) => (
                  <tr key={dep.uid} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={`${adminTdClass} uppercase text-xs font-medium`}>{dep.target}</td>
                    <td className={adminTdClass}>
                      <AdminBadge
                        tone={
                          dep.state === "READY"
                            ? "success"
                            : dep.state === "ERROR"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {dep.state}
                      </AdminBadge>
                    </td>
                    <td className={adminTdClass}>
                      <div className="text-xs font-medium truncate max-w-[260px]">
                        {dep.commitMessage || dep.url}
                      </div>
                      <div className="text-[11px] text-[var(--admin-text-subtle)]">
                        {dep.branch || "main"} · {dep.commitSha ? String(dep.commitSha).slice(0, 7) : "—"} ·{" "}
                        {dep.commitAuthor || "Git"}
                      </div>
                    </td>
                    <td className={`${adminTdClass} tabular-nums text-xs`}>
                      {dep.buildDurationSec !== null ? `${dep.buildDurationSec}s` : "—"}
                    </td>
                    <td className={`${adminTdClass} text-xs text-red-400`}>
                      {dep.errorMessage || dep.errorCode || "—"}
                    </td>
                    <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                      {formatTechTimestamp(dep.createdAt)}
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
