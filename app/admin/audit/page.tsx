"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search, ChevronLeft, ChevronRight } from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  AdminBadge,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";
import { formatDate } from "@/lib/utils";

interface AuditRow {
  id: string;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  beforeState: string | null;
  afterState: string | null;
  ipAddress: string | null;
  createdAt: string;
  adminActor?: { id: string; name: string; email: string; role: string; deletedAt: string | null } | null;
}

function actionTone(action: string): "success" | "warning" | "danger" | "info" | "neutral" {
  switch (action) {
    case "CREATE":
    case "REACTIVATE":
    case "LOGIN":
      return "success";
    case "DELETE":
    case "DISABLE":
    case "SECURITY_LOCKOUT":
      return "danger";
    case "INVITE":
    case "PASSWORD_CHANGE":
      return "warning";
    case "UPDATE":
    case "STATUS_CHANGE":
      return "info";
    default:
      return "neutral";
  }
}

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const loadAuditLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "40" });
      if (search.trim()) qs.set("search", search.trim());
      if (actionFilter !== "ALL") qs.set("action", actionFilter);
      if (entityFilter !== "ALL") qs.set("entity", entityFilter);

      const res = await fetch(`/api/admin/audit?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setLogs(data.logs || []);
        setTotalPages(data.totalPages || 1);
        setTotal(data.total || 0);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [page, search, actionFilter, entityFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAuditLogs();
    }, 200);
    return () => clearTimeout(t);
  }, [loadAuditLogs]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Audit log"
        subtitle={`Immutable record of who did what and when (${total} events).`}
        actions={
          <AdminButton type="button" variant="secondary" size="sm" onClick={() => void loadAuditLogs()}>
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </AdminButton>
        }
      />

      <AdminCard
        title="Security & Operations Trail"
        noPadding
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search actor, entity ID, IP..."
                className="h-10 pl-9 pr-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
              />
            </div>
            <select
              value={actionFilter}
              onChange={(e) => {
                setPage(1);
                setActionFilter(e.target.value);
              }}
              aria-label="Filter by action"
              className="h-10 px-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
            >
              <option value="ALL">All actions</option>
              <option value="CREATE">CREATE</option>
              <option value="UPDATE">UPDATE</option>
              <option value="DELETE">DELETE</option>
              <option value="INVITE">INVITE</option>
              <option value="DISABLE">DISABLE</option>
              <option value="REACTIVATE">REACTIVATE</option>
              <option value="PASSWORD_CHANGE">PASSWORD_CHANGE</option>
              <option value="LOGIN">LOGIN</option>
              <option value="LOGOUT">LOGOUT</option>
              <option value="SECURITY_LOCKOUT">SECURITY_LOCKOUT</option>
            </select>
            <select
              value={entityFilter}
              onChange={(e) => {
                setPage(1);
                setEntityFilter(e.target.value);
              }}
              aria-label="Filter by entity"
              className="h-10 px-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
            >
              <option value="ALL">All entities</option>
              <option value="AdminUser">AdminUser</option>
              <option value="Product">Product</option>
              <option value="Stock">Stock</option>
              <option value="Order">Order</option>
              <option value="Coupon">Coupon</option>
              <option value="StoreSetting">StoreSetting</option>
              <option value="CustomerFeedback">CustomerFeedback</option>
              <option value="Auth">Auth</option>
            </select>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={adminThClass}>When</th>
                <th className={adminThClass}>Actor</th>
                <th className={adminThClass}>Action</th>
                <th className={adminThClass}>Target</th>
                <th className={adminThClass}>Details</th>
                <th className={adminThClass}>IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--admin-text-muted)]">
                    Loading audit log...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--admin-text-muted)]">
                    No matching audit records found.
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)] whitespace-nowrap`}>
                      {formatDate(row.createdAt)}
                    </td>
                    <td className={adminTdClass}>
                      <div className="text-xs font-medium text-[var(--admin-text)]">
                        {row.adminActor?.name || row.actorEmail || "System"}
                        {row.adminActor?.deletedAt ? " (Archived)" : ""}
                      </div>
                      <div className="text-[11px] text-[var(--admin-text-muted)]">
                        {row.actorEmail || "—"} {row.actorRole ? `· ${row.actorRole}` : ""}
                      </div>
                    </td>
                    <td className={adminTdClass}>
                      <AdminBadge tone={actionTone(row.action)}>{row.action}</AdminBadge>
                    </td>
                    <td className={`${adminTdClass} text-xs`}>
                      <div className="font-medium">{row.entity}</div>
                      {row.entityId && (
                        <div className="text-[11px] font-mono text-[var(--admin-text-subtle)] truncate max-w-[140px]">
                          {row.entityId}
                        </div>
                      )}
                    </td>
                    <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)] max-w-xs truncate`}>
                      {row.afterState || row.beforeState || "—"}
                    </td>
                    <td className={`${adminTdClass} text-xs font-mono text-[var(--admin-text-subtle)]`}>
                      {row.ipAddress || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-[var(--admin-border)] flex items-center justify-between text-xs text-[var(--admin-text-muted)]">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </AdminButton>
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </AdminButton>
            </div>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
