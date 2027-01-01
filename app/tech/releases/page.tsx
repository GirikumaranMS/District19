"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminPageHeader, AdminCard, AdminStatCard, AdminBadge, adminThClass, adminTdClass } from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge, formatTechTimestamp } from "@/components/tech/TechServiceShared";

export default function TechReleasesPage() {
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const r = await fetch("/api/tech/releases", {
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
  const live = d.liveDeployment || {};
  const latestMain = d.latestMainCommit || {};
  const runs: Array<any> = d.workflowRuns || [];
  const commits: Array<any> = d.recentCommits || [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Git & Releases"
        subtitle={`Repository parity and GitHub Actions CI status for ${d.repo || "GirikumaranMS/District19"}`}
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
          label="Live commit vs main"
          value={
            loading
              ? "Loading..."
              : d.matchesMain === true
                ? "In sync"
                : d.matchesMain === false
                  ? "Behind / Diverged"
                  : "Unverified"
          }
          hint={
            live.commitSha
              ? `Live ${String(live.commitSha).slice(0, 7)} · main ${
                  latestMain.sha ? String(latestMain.sha).slice(0, 7) : "—"
                }`
              : "Set VERCEL_GIT_COMMIT_SHA or run local git"
          }
        />
        <AdminStatCard
          label="Active branch"
          value={loading ? "Loading..." : live.branch || d.defaultBranch || "main"}
          hint={live.author ? `Author: ${live.author}` : "Latest build"}
        />
        <AdminStatCard
          label="Last push to GitHub"
          value={loading ? "Loading..." : d.lastPushAt ? formatTechTimestamp(d.lastPushAt) : "—"}
          hint={d.githubConfigured ? "Read-only GITHUB_TOKEN active" : "Set GITHUB_TOKEN if private"}
        />
        <AdminStatCard
          label="Latest CI workflow"
          value={
            loading
              ? "Loading..."
              : d.latestCi?.conclusion || d.latestCi?.status || "No CI runs"
          }
          hint={d.latestCi?.name || "GitHub Actions"}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminCard title="Recent commits on main" noPadding>
          {commits.length === 0 ? (
            <div className="p-6 text-sm text-[var(--admin-text-muted)]">
              No GitHub commits returned (check GITHUB_TOKEN for private repo access).
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className={adminThClass}>SHA</th>
                    <th className={adminThClass}>Message & Author</th>
                    <th className={`${adminThClass} text-right`}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {commits.map((c) => (
                    <tr key={c.sha} className="hover:bg-[var(--admin-surface-2)]">
                      <td className={`${adminTdClass} font-mono text-xs`}>
                        {c.sha.slice(0, 7)}
                      </td>
                      <td className={adminTdClass}>
                        <div className="text-xs font-medium truncate max-w-[260px]">{c.message}</div>
                        <div className="text-[11px] text-[var(--admin-text-subtle)]">{c.author}</div>
                      </td>
                      <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                        {formatTechTimestamp(c.date)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>

        <AdminCard title="GitHub Actions CI runs" noPadding>
          {runs.length === 0 ? (
            <div className="p-6 text-sm text-[var(--admin-text-muted)]">No CI workflow runs returned.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className={adminThClass}>Workflow</th>
                    <th className={adminThClass}>Result</th>
                    <th className={`${adminThClass} text-right`}>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={r.id} className="hover:bg-[var(--admin-surface-2)]">
                      <td className={adminTdClass}>
                        <div className="text-xs font-medium">{r.name}</div>
                        <div className="text-[11px] text-[var(--admin-text-subtle)]">
                          {r.branch} · {r.commitSha.slice(0, 7)}
                        </div>
                      </td>
                      <td className={adminTdClass}>
                        <AdminBadge
                          tone={
                            r.conclusion === "success"
                              ? "success"
                              : r.conclusion === "failure"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {r.conclusion || r.status}
                        </AdminBadge>
                      </td>
                      <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                        {formatTechTimestamp(r.createdAt)}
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
