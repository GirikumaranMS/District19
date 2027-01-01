"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminPageHeader, AdminCard, AdminStatCard } from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge } from "@/components/tech/TechServiceShared";

export default function TechRedisPage() {
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const r = await fetch("/api/tech/services/redis", {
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

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Redis Cache"
        subtitle="Connection state, PING latency, memory usage, key count, and cache hit efficiency"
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
          label="Connection"
          value={loading ? "Loading..." : d.connected ? "Connected" : d.configured ? "Down" : "Not configured"}
          hint={d.redisVersion ? `Redis ${d.redisVersion}` : "REDIS_URL"}
        />
        <AdminStatCard
          label="PING latency"
          value={loading ? "Loading..." : typeof d.pingMs === "number" ? `${d.pingMs} ms` : "—"}
          hint="Round-trip response"
        />
        <AdminStatCard
          label="Used memory"
          value={loading ? "Loading..." : d.usedMemoryHuman || "—"}
          hint={d.peakMemoryHuman ? `Peak: ${d.peakMemoryHuman}` : "Memory INFO"}
        />
        <AdminStatCard
          label="Key count"
          value={loading ? "Loading..." : d.keyCount ?? "—"}
          hint={typeof d.hitRatePct === "number" ? `Hit rate: ${d.hitRatePct}%` : "DBSIZE"}
        />
      </div>

      <AdminCard title="Redis diagnostics">
        {d.error ? (
          <p className="text-sm text-red-400">{d.error}</p>
        ) : !d.configured ? (
          <p className="text-sm text-[var(--admin-text-muted)]">
            Redis is optional in District19 — when <code className="text-[var(--admin-text)]">REDIS_URL</code> is unset, storefront reads fall back cleanly to PostgreSQL.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[var(--admin-text-muted)]">Keyspace hits / misses</div>
              <div className="text-sm font-semibold text-[var(--admin-text)] mt-1 tabular-nums">
                {d.keyspaceHits ?? 0} / {d.keyspaceMisses ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[var(--admin-text-muted)]">Evicted keys</div>
              <div className="text-sm font-semibold text-[var(--admin-text)] mt-1 tabular-nums">
                {d.evictedKeys ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[var(--admin-text-muted)]">Uptime (days)</div>
              <div className="text-sm font-semibold text-[var(--admin-text)] mt-1 tabular-nums">
                {d.uptimeDays ?? "—"}
              </div>
            </div>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
