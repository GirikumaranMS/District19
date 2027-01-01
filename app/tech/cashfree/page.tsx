"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminPageHeader, AdminCard, AdminStatCard, AdminBadge, adminThClass, adminTdClass } from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge, formatTechTimestamp } from "@/components/tech/TechServiceShared";

export default function TechCashfreePage() {
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const r = await fetch("/api/tech/services/cashfree", {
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
  const mismatches: Array<any> = d.unrecordedPaidOrders || [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Cashfree Payments"
        subtitle="Non-transactional API reachability, webhook signature verification, and paid-order reconciliation"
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
          label="Gateway mode"
          value={loading ? "Loading..." : String(d.mode || "production").toUpperCase()}
          hint={d.credentialsValid ? "API reachability OK (read-only GET)" : d.apiError || "Check env keys"}
        />
        <AdminStatCard
          label="Webhooks (7 days)"
          value={loading ? "Loading..." : d.webhookEvents7d ?? 0}
          hint={`${d.webhookSigFailures7d ?? 0} signature failures`}
        />
        <AdminStatCard
          label="Failed payments (7d)"
          value={loading ? "Loading..." : d.failedPayments7d ?? 0}
          hint="DB records marked FAILED"
        />
        <AdminStatCard
          label="Paid but unrecorded"
          value={loading ? "Loading..." : mismatches.length}
          hint="Stale PENDING orders checked safely"
        />
      </div>

      <AdminCard title="Orders paid on Cashfree / pending reconciliation" noPadding>
        {mismatches.length === 0 ? (
          <div className="p-6 text-sm text-[var(--admin-text-muted)]">
            No stale pending order mismatches detected in the last 7 days.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Order #</th>
                  <th className={adminThClass}>Amount (INR)</th>
                  <th className={adminThClass}>Condition</th>
                  <th className={`${adminThClass} text-right`}>Created</th>
                </tr>
              </thead>
              <tbody>
                {mismatches.map((m) => (
                  <tr key={m.orderNumber} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={`${adminTdClass} font-semibold`}>{m.orderNumber}</td>
                    <td className={`${adminTdClass} tabular-nums`}>₹{m.amount}</td>
                    <td className={adminTdClass}>
                      <AdminBadge tone="danger">{m.cashfreeStatus}</AdminBadge>
                    </td>
                    <td className={`${adminTdClass} text-right text-xs text-[var(--admin-text-muted)]`}>
                      {formatTechTimestamp(m.createdAt)}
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
