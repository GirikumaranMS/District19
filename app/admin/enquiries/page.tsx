"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Package, Bell, Mail, Trash2, Check, Plus, RefreshCw } from "lucide-react";
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminPageHeader,
  adminInputClass,
  adminSelectClass,
  adminTdClass,
  adminThClass,
} from "@/components/admin/AdminUI";

interface BulkEnquiryRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  company: string | null;
  quantity: number;
  garmentsOfInterest: string | null;
  printRequirements: string | null;
  quoteAmount: number | null;
  status: string;
  createdAt: string;
}

interface StockAlertRow {
  id: string;
  garment: string;
  color: string;
  size: string;
  email: string;
  status: string;
  createdAt: string;
}

interface SubscriberRow {
  id: string;
  email: string;
  isActive: boolean;
  createdAt: string;
}

const HEADERS = {
  "Content-Type": "application/json",
  "x-district19-client": "admin",
};

export default function AdminEnquiriesPage() {
  const [tab, setTab] = useState<"bulk" | "stock" | "newsletter">("bulk");
  const [enquiries, setEnquiries] = useState<BulkEnquiryRow[]>([]);
  const [alerts, setAlerts] = useState<StockAlertRow[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [newSubEmail, setNewSubEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, aRes, sRes] = await Promise.all([
        fetch("/api/admin/bulk-enquiries", { cache: "no-store" }),
        fetch("/api/admin/stock-alerts", { cache: "no-store" }),
        fetch("/api/admin/newsletter", { cache: "no-store" }),
      ]);
      if (bRes.ok) setEnquiries((await bRes.json()).enquiries || []);
      if (aRes.ok) setAlerts((await aRes.json()).alerts || []);
      if (sRes.ok) setSubscribers((await sRes.json()).subscribers || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const updateBulk = async (row: BulkEnquiryRow) => {
    const res = await fetch("/api/admin/bulk-enquiries", {
      method: "PATCH",
      headers: HEADERS,
      body: JSON.stringify({
        id: row.id,
        status: row.status,
        quoteAmount: row.quoteAmount,
      }),
    });
    if (res.ok) {
      setNotice("Bulk enquiry updated.");
      await loadAll();
    }
  };

  const deleteBulk = async (id: string) => {
    const res = await fetch(`/api/admin/bulk-enquiries?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-district19-client": "admin" },
    });
    if (res.ok) {
      setNotice("Bulk enquiry deleted.");
      await loadAll();
    }
  };

  const updateAlertStatus = async (id: string, status: string) => {
    const res = await fetch("/api/admin/stock-alerts", {
      method: "PATCH",
      headers: HEADERS,
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setNotice("Stock alert updated.");
      await loadAll();
    }
  };

  const deleteAlert = async (id: string) => {
    const res = await fetch(`/api/admin/stock-alerts?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-district19-client": "admin" },
    });
    if (res.ok) {
      setNotice("Stock alert removed.");
      await loadAll();
    }
  };

  const addSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubEmail.trim()) return;
    const res = await fetch("/api/admin/newsletter", {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({ email: newSubEmail.trim(), isActive: true }),
    });
    if (res.ok) {
      setNewSubEmail("");
      setNotice("Subscriber saved.");
      await loadAll();
    }
  };

  const toggleSubscriber = async (row: SubscriberRow) => {
    const res = await fetch("/api/admin/newsletter", {
      method: "PATCH",
      headers: HEADERS,
      body: JSON.stringify({ id: row.id, isActive: !row.isActive }),
    });
    if (res.ok) {
      setNotice("Subscriber updated.");
      await loadAll();
    }
  };

  const deleteSubscriber = async (id: string) => {
    const res = await fetch(`/api/admin/newsletter?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-district19-client": "admin" },
    });
    if (res.ok) {
      setNotice("Subscriber deleted.");
      await loadAll();
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Enquiries & alerts"
        subtitle="Manage bulk custom print leads, back-in-stock requests, and newsletter subscribers."
        actions={
          <AdminButton variant="secondary" onClick={() => void loadAll()} isLoading={loading}>
            <RefreshCw className="w-4 h-4" /> Refresh
          </AdminButton>
        }
      />

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-700/50 text-emerald-300 text-xs">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <AdminButton variant={tab === "bulk" ? "primary" : "secondary"} onClick={() => setTab("bulk")}>
          <Package className="w-4 h-4" /> Bulk enquiries ({enquiries.length})
        </AdminButton>
        <AdminButton variant={tab === "stock" ? "primary" : "secondary"} onClick={() => setTab("stock")}>
          <Bell className="w-4 h-4" /> Stock alerts ({alerts.length})
        </AdminButton>
        <AdminButton variant={tab === "newsletter" ? "primary" : "secondary"} onClick={() => setTab("newsletter")}>
          <Mail className="w-4 h-4" /> Subscribers ({subscribers.length})
        </AdminButton>
      </div>

      {tab === "bulk" && (
        <AdminCard>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={adminThClass}>Customer & Org</th>
                  <th className={adminThClass}>Qty & Requirements</th>
                  <th className={adminThClass}>Quote (₹)</th>
                  <th className={adminThClass}>Status</th>
                  <th className={`${adminThClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {enquiries.map((row) => (
                  <tr key={row.id}>
                    <td className={adminTdClass}>
                      <div className="font-semibold text-xs">{row.fullName}</div>
                      <div className="text-xs text-[var(--admin-text-muted)]">
                        {row.email} · {row.phone}
                      </div>
                      {row.company && <div className="text-xs text-amber-400">{row.company}</div>}
                    </td>
                    <td className={adminTdClass}>
                      <div className="font-semibold text-xs">{row.quantity} pcs</div>
                      <div className="text-xs text-[var(--admin-text-muted)] max-w-xs line-clamp-2">
                        {row.garmentsOfInterest || row.printRequirements || "Custom inquiry"}
                      </div>
                    </td>
                    <td className={adminTdClass}>
                      <input
                        type="number"
                        value={row.quoteAmount ?? ""}
                        onChange={(e) =>
                          setEnquiries((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? { ...r, quoteAmount: e.target.value ? Number(e.target.value) : null }
                                : r
                            )
                          )
                        }
                        placeholder="0"
                        className={`${adminInputClass} !w-28`}
                      />
                    </td>
                    <td className={adminTdClass}>
                      <select
                        value={row.status}
                        onChange={(e) =>
                          setEnquiries((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, status: e.target.value } : r))
                          )
                        }
                        className={`${adminSelectClass} !w-36`}
                      >
                        <option value="NEW">New</option>
                        <option value="CONTACTED">Contacted</option>
                        <option value="QUOTED">Quoted</option>
                        <option value="CONFIRMED">Confirmed</option>
                        <option value="DECLINED">Declined</option>
                      </select>
                    </td>
                    <td className={`${adminTdClass} text-right`}>
                      <div className="inline-flex gap-1.5">
                        <AdminButton size="sm" onClick={() => void updateBulk(row)}>
                          <Check className="w-3.5 h-3.5" />
                        </AdminButton>
                        <AdminButton size="sm" variant="danger" onClick={() => void deleteBulk(row.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </AdminButton>
                      </div>
                    </td>
                  </tr>
                ))}
                {enquiries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-[var(--admin-text-muted)]">
                      No bulk enquiries submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}

      {tab === "stock" && (
        <AdminCard>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={adminThClass}>Garment & Variant</th>
                  <th className={adminThClass}>Customer Email</th>
                  <th className={adminThClass}>Status</th>
                  <th className={adminThClass}>Requested</th>
                  <th className={`${adminThClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((a) => (
                  <tr key={a.id}>
                    <td className={adminTdClass}>
                      <div className="font-semibold text-xs">{a.garment}</div>
                      <div className="text-xs text-[var(--admin-text-muted)]">
                        {a.color} · Size {a.size}
                      </div>
                    </td>
                    <td className={adminTdClass}>{a.email}</td>
                    <td className={adminTdClass}>
                      <select
                        value={a.status}
                        onChange={(e) => void updateAlertStatus(a.id, e.target.value)}
                        className={`${adminSelectClass} !w-36`}
                      >
                        <option value="PENDING">Pending</option>
                        <option value="NOTIFIED">Notified</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </td>
                    <td className={adminTdClass}>{new Date(a.createdAt).toLocaleDateString()}</td>
                    <td className={`${adminTdClass} text-right`}>
                      <AdminButton size="sm" variant="danger" onClick={() => void deleteAlert(a.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </AdminButton>
                    </td>
                  </tr>
                ))}
                {alerts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-[var(--admin-text-muted)]">
                      No back-in-stock requests recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}

      {tab === "newsletter" && (
        <AdminCard className="space-y-4">
          <form onSubmit={addSubscriber} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              value={newSubEmail}
              onChange={(e) => setNewSubEmail(e.target.value)}
              placeholder="Add subscriber email..."
              className={adminInputClass}
              required
            />
            <AdminButton type="submit">
              <Plus className="w-4 h-4" /> Add subscriber
            </AdminButton>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={adminThClass}>Email</th>
                  <th className={adminThClass}>Status</th>
                  <th className={adminThClass}>Joined</th>
                  <th className={`${adminThClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {subscribers.map((s) => (
                  <tr key={s.id}>
                    <td className={adminTdClass}>{s.email}</td>
                    <td className={adminTdClass}>
                      <AdminBadge tone={s.isActive ? "success" : "neutral"}>
                        {s.isActive ? "Subscribed" : "Unsubscribed"}
                      </AdminBadge>
                    </td>
                    <td className={adminTdClass}>{new Date(s.createdAt).toLocaleDateString()}</td>
                    <td className={`${adminTdClass} text-right`}>
                      <div className="inline-flex gap-2">
                        <AdminButton size="sm" variant="secondary" onClick={() => void toggleSubscriber(s)}>
                          {s.isActive ? "Unsubscribe" : "Reactivate"}
                        </AdminButton>
                        <AdminButton size="sm" variant="danger" onClick={() => void deleteSubscriber(s.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </AdminButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}
    </div>
  );
}
