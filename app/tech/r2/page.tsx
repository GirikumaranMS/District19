"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FlaskConical } from "lucide-react";
import { AdminPageHeader, AdminCard, AdminStatCard, AdminButton, AdminBadge } from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge } from "@/components/tech/TechServiceShared";

export default function TechR2Page() {
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (opts: { force?: boolean; probe?: boolean } = {}) => {
    if (opts.force) setRefreshing(true);
    try {
      const r = await fetch("/api/tech/services/r2", {
        method: opts.force ? "POST" : "GET",
        headers: opts.force
          ? { "Content-Type": "application/json", "x-district19-client": "admin" }
          : undefined,
        body: opts.force ? JSON.stringify({ probe: Boolean(opts.probe) }) : undefined,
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
    void load();
  }, [load]);

  const check = res?.check;
  const d = check?.data || {};
  const probe = d.probeResult || {};
  const isDeveloper = res?.viewerRole === "DEVELOPER";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Cloudflare R2 Storage"
        subtitle="Bucket capacity, object count, public CDN config, and safe dedicated-file probe"
        actions={check ? <TechStatusBadge status={check.status} /> : undefined}
      />

      <TechCheckMetaBar
        checkedAt={check?.checkedAt}
        cached={check?.cached}
        latencyMs={check?.latencyMs}
        viewerRole={res?.viewerRole}
        refreshing={refreshing}
        onRefresh={() => void load({ force: true, probe: false })}
        extraActions={
          isDeveloper ? (
            <AdminButton
              type="button"
              variant="primary"
              size="sm"
              isLoading={refreshing}
              onClick={() => void load({ force: true, probe: true })}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Run safe upload/read probe</span>
            </AdminButton>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label="Bucket status"
          value={loading ? "Loading..." : d.configured ? d.bucketName || "Configured" : "Not configured"}
          hint={d.publicUrl || "No custom R2_PUBLIC_URL"}
        />
        <AdminStatCard
          label="Object count"
          value={loading ? "Loading..." : d.objectCount !== undefined ? `${d.objectCount}${d.truncated ? "+" : ""}` : "—"}
          hint={d.truncated ? "Scan capped at 5,000 objects" : "Total objects in bucket"}
        />
        <AdminStatCard
          label="Storage used"
          value={loading ? "Loading..." : d.storageMb !== undefined ? `${d.storageMb} MB` : "—"}
          hint="Measured from ListObjectsV2"
        />
        <AdminStatCard
          label="Dedicated probe"
          value={loading ? "Loading..." : probe.ran ? (probe.readOk ? "Passed" : "Failed") : "Not run"}
          hint="Uses _tech/health-probe-*.txt only"
        />
      </div>

      <AdminCard title="Probe & error details">
        {d.error ? (
          <p className="text-sm text-red-400">{d.error}</p>
        ) : probe.ran ? (
          <div className="flex flex-wrap gap-3 text-xs items-center">
            <AdminBadge tone={probe.uploadOk ? "success" : "danger"}>
              Upload: {probe.uploadOk ? "OK" : "Failed"}
            </AdminBadge>
            <AdminBadge tone={probe.readOk ? "success" : "danger"}>
              Read & verify: {probe.readOk ? "OK" : "Failed"}
            </AdminBadge>
            <AdminBadge tone={probe.deleteOk ? "success" : "warning"}>
              Cleanup: {probe.deleteOk ? "Removed" : "Check"}
            </AdminBadge>
            {probe.publicReadStatus && (
              <span className="text-[var(--admin-text-muted)]">
                Public CDN HTTP status: {probe.publicReadStatus}
              </span>
            )}
            {probe.error && <span className="text-red-400">{probe.error}</span>}
          </div>
        ) : (
          <p className="text-sm text-[var(--admin-text-muted)]">
            Run a safe upload/read/delete probe using a temporary{" "}
            <code className="text-[var(--admin-text)]">_tech/health-probe-*.txt</code> file without touching customer or product assets.
          </p>
        )}
      </AdminCard>
    </div>
  );
}
