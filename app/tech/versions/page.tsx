"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminPageHeader, AdminCard, AdminStatCard, AdminBadge, adminThClass, adminTdClass } from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge } from "@/components/tech/TechServiceShared";

export default function TechVersionsPage() {
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<"all" | "outdated" | "vulnerable">("all");

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const r = await fetch("/api/tech/versions", {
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
  const packages: Array<any> = d.packages || [];
  const filtered = packages.filter((p) => {
    if (filter === "vulnerable") return (p.vulnerabilities || []).length > 0 || Boolean(p.eolWarning);
    if (filter === "outdated") return p.drift === "minor_behind" || p.drift === "major_behind";
    return true;
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Versions & Vulnerabilities"
        subtitle="Runtime, framework, database, latest npm packages, OSV CVEs, and EOL checks (cached 12h)"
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
          label="App & Framework"
          value={loading ? "Loading..." : `v${d.appVersion || "1.0.0"}`}
          hint={`Next.js ${d.frameworkVersion || "—"} · React ${d.reactVersion || "—"}`}
        />
        <AdminStatCard
          label="Node.js runtime"
          value={loading ? "Loading..." : d.nodeVersion || "—"}
          hint={d.nodeEol ? `${d.nodeEol.status} (EOL ${d.nodeEol.eolDate})` : "Checking EOL"}
        />
        <AdminStatCard
          label="Known CVEs (OSV)"
          value={loading ? "Loading..." : d.vulnCount ?? 0}
          hint={`${packages.length} packages scanned`}
        />
        <AdminStatCard
          label="Outdated packages"
          value={loading ? "Loading..." : d.outdatedCount ?? 0}
          hint={`${d.majorBehindCount ?? 0} major upgrades behind`}
        />
      </div>

      {d.eolFlags && d.eolFlags.length > 0 && (
        <AdminCard title="End-of-life & maintenance warnings">
          <div className="flex flex-wrap gap-2">
            {d.eolFlags.map((f: string, idx: number) => (
              <AdminBadge key={idx} tone="warning">
                {f}
              </AdminBadge>
            ))}
          </div>
        </AdminCard>
      )}

      <AdminCard title="PostgreSQL server">
        <p className="text-xs text-[var(--admin-text-muted)] break-all">
          {d.postgresVersion || "Fetching database engine version..."}
        </p>
      </AdminCard>

      <AdminCard
        title={`Dependencies (${filtered.length})`}
        noPadding
        actions={
          <div className="inline-flex rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-0.5 text-xs">
            {(["all", "outdated", "vulnerable"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-2.5 py-1 rounded-[6px] capitalize ${
                  filter === k
                    ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] font-medium"
                    : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={adminThClass}>Package</th>
                <th className={adminThClass}>Installed</th>
                <th className={adminThClass}>Latest npm</th>
                <th className={adminThClass}>Status</th>
                <th className={`${adminThClass} text-right`}>Advisories / EOL</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((pkg) => (
                <tr key={pkg.name} className="hover:bg-[var(--admin-surface-2)]">
                  <td className={adminTdClass}>
                    <div className="font-medium text-xs">{pkg.name}</div>
                    <div className="text-[11px] text-[var(--admin-text-subtle)]">
                      {pkg.isDev ? "devDependency" : "dependency"} · spec {pkg.declaredSpec}
                    </div>
                  </td>
                  <td className={`${adminTdClass} font-mono text-xs`}>{pkg.installedVersion}</td>
                  <td className={`${adminTdClass} font-mono text-xs text-[var(--admin-text-muted)]`}>
                    {pkg.latestVersion || "—"}
                  </td>
                  <td className={adminTdClass}>
                    <AdminBadge
                      tone={
                        pkg.drift === "major_behind"
                          ? "warning"
                          : pkg.drift === "minor_behind"
                            ? "info"
                            : "success"
                      }
                    >
                      {pkg.drift === "major_behind"
                        ? "Major behind"
                        : pkg.drift === "minor_behind"
                          ? "Update available"
                          : pkg.drift === "current"
                            ? "Current"
                            : "Unknown"}
                    </AdminBadge>
                  </td>
                  <td className={`${adminTdClass} text-right text-xs`}>
                    {(pkg.vulnerabilities || []).length > 0 ? (
                      <span className="text-red-400 font-semibold">
                        {pkg.vulnerabilities.map((v: any) => v.id).join(", ")}
                      </span>
                    ) : pkg.eolWarning ? (
                      <span className="text-amber-400">{pkg.eolWarning}</span>
                    ) : (
                      <span className="text-[var(--admin-text-subtle)]">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
