"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminPageHeader, AdminCard, AdminStatCard, AdminBadge } from "@/components/admin/AdminUI";
import { TechCheckMetaBar, TechStatusBadge, formatTechTimestamp } from "@/components/tech/TechServiceShared";

export default function TechDomainPage() {
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const r = await fetch("/api/tech/services/domain", {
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
  const ssl = d.ssl || {};
  const reg = d.domainRegistration || {};
  const redirects = d.redirects || {};
  const warnings: Array<any> = d.expiryWarnings || [];
  const dnsData = d.dns || {};

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Domain, DNS & SSL"
        subtitle={`Live DNS, TLS certificate expiry, domain expiry, and redirect checks for ${d.domain || "district19.in"}`}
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

      {warnings.length > 0 && (
        <AdminCard title="Expiry warnings (30 / 14 / 7 day thresholds)">
          <div className="flex flex-wrap gap-2">
            {warnings.map((w, idx) => (
              <AdminBadge key={idx} tone={w.tier === "7d" || w.tier === "expired" ? "danger" : "warning"}>
                {w.target}: {w.days} day(s) remaining ({w.tier} window)
              </AdminBadge>
            ))}
          </div>
        </AdminCard>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label="SSL certificate"
          value={
            loading
              ? "Loading..."
              : typeof ssl.daysRemaining === "number"
                ? `${ssl.daysRemaining} days`
                : ssl.ok
                  ? "Valid"
                  : "Error"
          }
          hint={ssl.issuer ? `Issuer: ${ssl.issuer}` : ssl.error || "Checking TLS"}
        />
        <AdminStatCard
          label="Domain expiry"
          value={
            loading
              ? "Loading..."
              : typeof reg.daysRemaining === "number"
                ? `${reg.daysRemaining} days`
                : "Unavailable"
          }
          hint={reg.expiryIso ? formatTechTimestamp(reg.expiryIso) : reg.source || "RDAP lookup"}
        />
        <AdminStatCard
          label="HTTPS redirect"
          value={loading ? "Loading..." : redirects.httpsRedirectOk ? "Active" : "Check"}
          hint={`HTTP status: ${redirects.httpProbe?.status ?? "N/A"}`}
        />
        <AdminStatCard
          label="www → apex redirect"
          value={loading ? "Loading..." : redirects.wwwRedirectOk ? "Active" : "Check"}
          hint={`www status: ${redirects.wwwProbe?.status ?? "N/A"}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminCard title="DNS Records">
          <div className="space-y-3 text-xs">
            {[
              { label: "A (IPv4)", items: dnsData.a },
              { label: "AAAA (IPv6)", items: dnsData.aaaa },
              { label: "www CNAME", items: dnsData.wwwCname },
              { label: "NS", items: dnsData.ns },
              {
                label: "MX",
                items: (dnsData.mx || []).map((m: any) => `${m.priority} ${m.exchange}`),
              },
              { label: "TXT", items: dnsData.txt },
              { label: "DMARC (_dmarc)", items: dnsData.dmarc },
            ].map((row) => (
              <div key={row.label} className="border-b border-[var(--admin-border)] pb-2 last:border-b-0">
                <div className="font-semibold text-[var(--admin-text)] mb-1">{row.label}</div>
                <div className="text-[var(--admin-text-muted)] break-all">
                  {Array.isArray(row.items) && row.items.length > 0 ? row.items.join(" | ") : "None"}
                </div>
              </div>
            ))}
          </div>
        </AdminCard>

        <AdminCard title="TLS & Redirect Probes">
          <div className="space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--admin-text-muted)]">Certificate subject</span>
              <span className="font-medium text-[var(--admin-text)]">{ssl.subject || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--admin-text-muted)]">Valid from</span>
              <span className="text-[var(--admin-text)]">{formatTechTimestamp(ssl.validFrom)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--admin-text-muted)]">Valid until</span>
              <span className="text-[var(--admin-text)]">{formatTechTimestamp(ssl.validTo)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[var(--admin-border)]">
              <span className="text-[var(--admin-text-muted)]">HTTP redirect target</span>
              <span className="text-[var(--admin-text)] truncate max-w-[260px]">
                {redirects.httpProbe?.location || redirects.httpProbe?.error || "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--admin-text-muted)]">www redirect target</span>
              <span className="text-[var(--admin-text)] truncate max-w-[260px]">
                {redirects.wwwProbe?.location || redirects.wwwProbe?.error || "—"}
              </span>
            </div>
          </div>
        </AdminCard>
      </div>
    </div>
  );
}
