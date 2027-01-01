"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { AdminBadge, AdminButton } from "@/components/admin/AdminUI";
import type { ServiceStatus } from "@/lib/tech/cache";

export function TechStatusBadge({ status }: { status: ServiceStatus | string }) {
  const clean = String(status || "unknown").toLowerCase();
  if (clean === "up") return <AdminBadge tone="success">Up</AdminBadge>;
  if (clean === "degraded") return <AdminBadge tone="warning">Degraded</AdminBadge>;
  if (clean === "down") return <AdminBadge tone="danger">Down</AdminBadge>;
  if (clean === "not_configured") return <AdminBadge tone="neutral">Not configured</AdminBadge>;
  return <AdminBadge tone="neutral">{status}</AdminBadge>;
}

export function formatTechTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Never";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "medium",
      hour12: false,
    });
  } catch {
    return iso;
  }
}

export function TechCheckMetaBar({
  checkedAt,
  cached,
  latencyMs,
  viewerRole,
  refreshing,
  onRefresh,
  refreshLabel = "Run live check",
  extraActions,
}: {
  checkedAt?: string | null;
  cached?: boolean;
  latencyMs?: number | null;
  viewerRole?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  refreshLabel?: string;
  extraActions?: React.ReactNode;
}) {
  const isDeveloper = viewerRole === "DEVELOPER";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center gap-3 text-[var(--admin-text-muted)]">
        <span>
          Last checked:{" "}
          <strong className="text-[var(--admin-text)]">
            {formatTechTimestamp(checkedAt)}
          </strong>
        </span>
        {typeof cached === "boolean" && (
          <span className="text-[var(--admin-text-subtle)]">
            · {cached ? "Cached snapshot" : "Fresh live probe"}
          </span>
        )}
        {typeof latencyMs === "number" && (
          <span className="text-[var(--admin-text-subtle)] tabular-nums">
            · {latencyMs} ms
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {extraActions}
        {onRefresh && isDeveloper && (
          <AdminButton
            type="button"
            variant="secondary"
            size="sm"
            isLoading={refreshing}
            onClick={onRefresh}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{refreshLabel}</span>
          </AdminButton>
        )}
        {!isDeveloper && (
          <span className="text-[11px] text-[var(--admin-text-subtle)]">
            Viewer mode · live probes restricted to Developer
          </span>
        )}
      </div>
    </div>
  );
}
