"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminStatCard,
  AdminButton,
  AdminBadge,
  adminInputClass,
  adminSelectClass,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge, formatTechTimestamp } from "@/components/tech/TechServiceShared";

export default function TechSecurityPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("ALL");
  const [category, setCategory] = useState("ALL");

  const load = useCallback(
    async (opts: { forceProbe?: boolean } = {}) => {
      if (opts.forceProbe) setRefreshing(true);
      try {
        const qs = new URLSearchParams();
        if (query.trim()) qs.set("q", query.trim());
        if (level !== "ALL") qs.set("level", level);
        if (category !== "ALL") qs.set("category", category);

        const r = await fetch(`/api/tech/security?${qs.toString()}`, {
          method: opts.forceProbe ? "POST" : "GET",
          headers: opts.forceProbe
            ? { "Content-Type": "application/json", "x-district19-client": "admin" }
            : undefined,
          body: opts.forceProbe
            ? JSON.stringify({ q: query.trim(), level, category })
            : undefined,
          cache: "no-store",
        });
        const json = await r.json().catch(() => null);
        if (r.ok && json?.ok) setData(json);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [query, level, category]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const hc = data?.headerCheck;
  const hcData = hc?.data || {};
  const stats = data?.stats || {};
  const rateLimits: Array<any> = data?.rateLimits || [];
  const logs: Array<any> = data?.logs || [];
  const auditLogs: Array<any> = data?.auditLogs || [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Security & Logs"
        subtitle="Failed logins, suspicious rate-limited IPs, live security headers, and PII-masked logs"
        actions={hc ? <TechStatusBadge status={hc.status} /> : undefined}
      />

      <TechCheckMetaBar
        checkedAt={hc?.checkedAt}
        cached={hc?.cached}
        latencyMs={hc?.latencyMs}
        viewerRole={data?.viewerRole}
        refreshing={refreshing}
        refreshLabel="Rescan headers & logs"
        onRefresh={() => void load({ forceProbe: true })}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label="Security headers"
          value={
            loading
              ? "Loading..."
              : `${hcData.presentCount ?? 0} / ${hcData.totalChecks ?? 6}`
          }
          hint={hcData.targetUrl || "district19.in"}
        />
        <AdminStatCard
          label="Active lockouts"
          value={loading ? "Loading..." : stats.activeLockoutsCount ?? 0}
          hint={`${stats.rateLimitEntriesCount ?? 0} tracked keys`}
        />
        <AdminStatCard
          label="Auth failures (24h)"
          value={loading ? "Loading..." : (stats.failedLogins24h ?? 0) + (stats.lockouts24h ?? 0)}
          hint="Combined portal security events"
        />
        <AdminStatCard
          label="Log entries matched"
          value={loading ? "Loading..." : logs.length}
          hint="All PII & secrets masked"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <AdminCard title="Live HTTP security headers" noPadding className="lg:col-span-6">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Header</th>
                  <th className={adminThClass}>Status</th>
                  <th className={adminThClass}>Observed / Recommended</th>
                </tr>
              </thead>
              <tbody>
                {(hcData.checks || []).map((c: any) => (
                  <tr key={c.header} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={`${adminTdClass} font-mono text-xs font-medium`}>{c.header}</td>
                    <td className={adminTdClass}>
                      <AdminBadge tone={c.present ? "success" : "warning"}>
                        {c.present ? "Present" : "Missing"}
                      </AdminBadge>
                    </td>
                    <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)] break-all`}>
                      {c.value || `Recommended: ${c.recommended}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>

        <AdminCard title="Rate limits & suspicious IPs (masked)" noPadding className="lg:col-span-6">
          {rateLimits.length === 0 ? (
            <div className="p-6 text-sm text-[var(--admin-text-muted)]">
              No active rate-limit records right now.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className={adminThClass}>Masked key</th>
                    <th className={adminThClass}>Attempts</th>
                    <th className={adminThClass}>State</th>
                    <th className={`${adminThClass} text-right`}>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {rateLimits.map((rl) => (
                    <tr key={rl.id} className="hover:bg-[var(--admin-surface-2)]">
                      <td className={`${adminTdClass} font-mono text-xs`}>{rl.maskedKey}</td>
                      <td className={`${adminTdClass} tabular-nums`}>{rl.attempts}</td>
                      <td className={adminTdClass}>
                        <AdminBadge tone={rl.isLocked ? "danger" : "neutral"}>
                          {rl.isLocked ? "Locked" : "Tracked"}
                        </AdminBadge>
                      </td>
                      <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                        {formatTechTimestamp(rl.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>

      {/* Searchable Telemetry Logs */}
      <AdminCard
        title="Searchable system, security & webhook logs"
        subtitle="Customer PII, IPs, emails, and tokens are scrubbed before persistence and display"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5"
        >
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search message, category, error..."
              className={`${adminInputClass} pl-10`}
            />
          </div>
          <div className="sm:col-span-2">
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className={adminSelectClass}
              aria-label="Log level filter"
            >
              {["ALL", "SECURITY", "ERROR", "WARN", "INFO"].map((lv) => (
                <option key={lv} value={lv}>
                  {lv === "ALL" ? "All levels" : lv}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={adminSelectClass}
              aria-label="Log category filter"
            >
              {["ALL", "auth", "webhook", "cashfree", "r2", "redis", "uptime", "cron", "system"].map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {cat === "ALL" ? "All categories" : cat}
                  </option>
                )
              )}
            </select>
          </div>
          <div className="sm:col-span-2">
            <AdminButton type="submit" variant="primary" className="w-full">
              Filter
            </AdminButton>
          </div>
        </form>

        {logs.length === 0 ? (
          <p className="text-sm text-[var(--admin-text-muted)]">No logs match your search.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Level</th>
                  <th className={adminThClass}>Category</th>
                  <th className={adminThClass}>Message</th>
                  <th className={adminThClass}>Masked Actor / IP</th>
                  <th className={`${adminThClass} text-right`}>Time</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={adminTdClass}>
                      <AdminBadge
                        tone={
                          l.level === "ERROR" || l.level === "SECURITY"
                            ? "danger"
                            : l.level === "WARN"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {l.level}
                      </AdminBadge>
                    </td>
                    <td className={`${adminTdClass} uppercase text-xs text-[var(--admin-text-muted)]`}>
                      {l.category}
                    </td>
                    <td className={adminTdClass}>
                      <div className="text-xs font-medium">{l.message}</div>
                      {l.metadataJson && (
                        <div className="text-[11px] font-mono text-[var(--admin-text-subtle)] break-all mt-0.5">
                          {l.metadataJson}
                        </div>
                      )}
                    </td>
                    <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)]`}>
                      {[l.actorMasked, l.ipMasked].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                      {formatTechTimestamp(l.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <AdminCard title="Masked platform audit log" noPadding>
        {auditLogs.length === 0 ? (
          <div className="p-6 text-sm text-[var(--admin-text-muted)]">No audit events matched.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Action</th>
                  <th className={adminThClass}>Entity</th>
                  <th className={adminThClass}>Actor (masked)</th>
                  <th className={adminThClass}>IP (masked)</th>
                  <th className={`${adminThClass} text-right`}>Time</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={a.id} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={`${adminTdClass} font-medium text-xs`}>{a.action}</td>
                    <td className={`${adminTdClass} text-xs`}>
                      {a.entity} {a.entityId ? `(${a.entityId})` : ""}
                    </td>
                    <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)]`}>
                      {a.actorMasked} ({a.actorRole})
                    </td>
                    <td className={`${adminTdClass} font-mono text-xs text-[var(--admin-text-muted)]`}>
                      {a.ipMasked}
                    </td>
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
