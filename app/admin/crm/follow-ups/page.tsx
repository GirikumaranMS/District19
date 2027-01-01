"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, CheckCircle2, RotateCcw, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import {
  AdminPageHeader,
  AdminCard,
  AdminStatCard,
  AdminButton,
  AdminBadge,
  AdminField,
  adminInputClass,
  adminSelectClass,
  adminTextareaClass,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";
import { Modal } from "@/components/ui/Modal";

export default function AdminFollowUpsPage() {
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [counts, setCounts] = useState({ openCount: 0, dueTodayCount: 0, doneCount: 0, total: 0 });
  const [filter, setFilter] = useState<"OPEN" | "DUE_TODAY" | "DONE" | "ALL">("OPEN");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [form, setForm] = useState({
    userId: "",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    title: "",
    dueDate: new Date().toISOString().slice(0, 10),
    assigneeName: "Admin",
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/crm/follow-ups?status=${filter}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setFollowUps(data.followUps || []);
        if (data.counts) setCounts(data.counts);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    if (!modalOpen || customers.length > 0) return;
    fetch("/api/admin/crm/customers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.customers) setCustomers(d.customers);
      })
      .catch(() => {});
  }, [modalOpen, customers.length]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/crm/follow-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setModalOpen(false);
        setForm({
          userId: "",
          customerName: "",
          customerEmail: "",
          customerPhone: "",
          title: "",
          dueDate: new Date().toISOString().slice(0, 10),
          assigneeName: "Admin",
          notes: "",
        });
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: "OPEN" | "DONE") => {
    await fetch("/api/admin/crm/follow-ups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
      body: JSON.stringify({ id, status }),
    });
    await load();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/crm/follow-ups?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-district19-client": "admin" },
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Follow-ups"
        subtitle="Manage due follow-ups, assignees, and customer callbacks synced with Dashboard."
        actions={
          <AdminButton type="button" onClick={() => setModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add follow-up</span>
          </AdminButton>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <AdminStatCard label="Open follow-ups" value={counts.openCount} />
        <AdminStatCard label="Due today or overdue" value={counts.dueTodayCount} />
        <AdminStatCard label="Completed" value={counts.doneCount} />
      </div>

      <div className="inline-flex rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-1">
        {(
          [
            { key: "OPEN", label: "Open" },
            { key: "DUE_TODAY", label: "Due today" },
            { key: "DONE", label: "Completed" },
            { key: "ALL", label: "All" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              filter === tab.key
                ? "bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] font-semibold"
                : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AdminCard title={`Follow-ups (${followUps.length})`} noPadding>
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--admin-text-muted)]">
            Loading follow-ups...
          </div>
        ) : followUps.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--admin-text-muted)]">
            No follow-ups in this view.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Customer</th>
                  <th className={adminThClass}>Task</th>
                  <th className={adminThClass}>Due</th>
                  <th className={adminThClass}>Assignee</th>
                  <th className={adminThClass}>Status</th>
                  <th className={`${adminThClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {followUps.map((f) => {
                  const isDueOrPast =
                    f.status === "OPEN" && new Date(f.dueDate).getTime() <= Date.now();
                  return (
                    <tr key={f.id} className="hover:bg-[var(--admin-surface-2)]/60">
                      <td className={adminTdClass}>
                        {f.userId ? (
                          <Link
                            href={`/admin/customers/${encodeURIComponent(f.userId)}`}
                            className="font-medium text-[var(--admin-text)] hover:underline"
                          >
                            {f.customerName}
                          </Link>
                        ) : (
                          <span className="font-medium">{f.customerName}</span>
                        )}
                        {f.customerEmail && (
                          <div className="text-xs text-[var(--admin-text-subtle)]">
                            {f.customerEmail}
                          </div>
                        )}
                      </td>
                      <td className={adminTdClass}>
                        <div>{f.title}</div>
                        {f.notes && (
                          <div className="text-xs text-[var(--admin-text-subtle)]">{f.notes}</div>
                        )}
                      </td>
                      <td
                        className={`${adminTdClass} whitespace-nowrap ${
                          isDueOrPast ? "text-amber-600 dark:text-amber-400 font-medium" : ""
                        }`}
                      >
                        {formatDate(f.dueDate)}
                      </td>
                      <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>
                        {f.assigneeName}
                      </td>
                      <td className={adminTdClass}>
                        <AdminBadge tone={f.status === "DONE" ? "success" : "warning"}>
                          {f.status === "DONE" ? "Done" : "Open"}
                        </AdminBadge>
                      </td>
                      <td className={`${adminTdClass} text-right`}>
                        <div className="inline-flex items-center gap-2">
                          <AdminButton
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              handleStatusChange(f.id, f.status === "OPEN" ? "DONE" : "OPEN")
                            }
                          >
                            {f.status === "OPEN" ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Done</span>
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reopen</span>
                              </>
                            )}
                          </AdminButton>
                          <button
                            type="button"
                            onClick={() => handleDelete(f.id)}
                            className="p-1.5 rounded text-red-600 dark:text-red-400 hover:bg-red-500/10"
                            title="Delete follow-up"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add follow-up">
        <form onSubmit={handleCreate} className="space-y-4">
          {customers.length > 0 && (
            <AdminField label="Select existing customer (optional)">
              <select
                value={form.userId}
                onChange={(e) => {
                  const id = e.target.value;
                  const match = customers.find((c) => c.id === id);
                  if (match) {
                    setForm((prev) => ({
                      ...prev,
                      userId: match.id,
                      customerName: match.name,
                      customerEmail: match.email !== "N/A" ? match.email : "",
                      customerPhone: match.phone !== "N/A" ? match.phone : "",
                    }));
                  } else {
                    setForm((prev) => ({ ...prev, userId: "" }));
                  }
                }}
                className={adminSelectClass}
              >
                <option value="">Choose customer or type below</option>
                {customers.slice(0, 100).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </AdminField>
          )}
          <AdminField label="Customer name">
            <input
              value={form.customerName}
              onChange={(e) => setForm((prev) => ({ ...prev, customerName: e.target.value }))}
              placeholder="Asha R."
              className={adminInputClass}
              required
            />
          </AdminField>
          <AdminField label="Task">
            <input
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. Send win-back coupon"
              className={adminInputClass}
              required
            />
          </AdminField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AdminField label="Due date">
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                className={adminInputClass}
                required
              />
            </AdminField>
            <AdminField label="Assignee">
              <input
                value={form.assigneeName}
                onChange={(e) => setForm((prev) => ({ ...prev, assigneeName: e.target.value }))}
                className={adminInputClass}
                required
              />
            </AdminField>
          </div>
          <AdminField label="Notes (optional)">
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
              className={adminTextareaClass}
            />
          </AdminField>
          <AdminButton type="submit" isLoading={saving} className="w-full">
            Save follow-up
          </AdminButton>
        </form>
      </Modal>
    </div>
  );
}
