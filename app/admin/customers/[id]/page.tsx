"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  MessageSquare,
  Mail,
  TicketPercent,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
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

export default function AdminCustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = decodeURIComponent(params.id);

  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Add note
  const [noteBody, setNoteBody] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Add follow-up
  const [followTitle, setFollowTitle] = useState("");
  const [followDue, setFollowDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [followAssignee, setFollowAssignee] = useState("Admin");
  const [savingFollow, setSavingFollow] = useState(false);

  // Outreach Modal
  const [channel, setChannel] = useState<"WHATSAPP" | "EMAIL" | "COUPON" | null>(null);
  const [subject, setSubject] = useState("Update from District19");
  const [message, setMessage] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [isMarketing, setIsMarketing] = useState(true);
  const [sending, setSending] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/crm/customers/${encodeURIComponent(customerId)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId]);

  const handleToggleOptIn = async (next: boolean) => {
    setBanner(null);
    const res = await fetch(`/api/admin/crm/customers/${encodeURIComponent(customerId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
      body: JSON.stringify({ marketingOptIn: next }),
    });
    if (res.ok) {
      setBanner({
        type: "ok",
        text: next ? "Customer opted in to marketing." : "Customer opted out of marketing.",
      });
      await load();
    }
  };

  const handleManualSegmentChange = async (manualSegment: string) => {
    const res = await fetch(`/api/admin/crm/customers/${encodeURIComponent(customerId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
      body: JSON.stringify({ manualSegment: manualSegment || null }),
    });
    if (res.ok) {
      setBanner({ type: "ok", text: "Customer segment updated." });
      await load();
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) return;
    setSavingNote(true);
    try {
      const res = await fetch(
        `/api/admin/crm/customers/${encodeURIComponent(customerId)}/notes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
          body: JSON.stringify({ body: noteBody.trim() }),
        }
      );
      if (res.ok) {
        setNoteBody("");
        setBanner({ type: "ok", text: "Note saved." });
        await load();
      }
    } finally {
      setSavingNote(false);
    }
  };

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followTitle.trim() || !data?.customer) return;
    setSavingFollow(true);
    try {
      const res = await fetch("/api/admin/crm/follow-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          userId: data.customer.id,
          customerName: data.customer.name,
          customerEmail: data.customer.email !== "N/A" ? data.customer.email : null,
          customerPhone: data.customer.phone !== "N/A" ? data.customer.phone : null,
          title: followTitle.trim(),
          dueDate: followDue,
          assigneeName: followAssignee.trim() || "Admin",
        }),
      });
      if (res.ok) {
        setFollowTitle("");
        setBanner({ type: "ok", text: "Follow-up scheduled." });
        await load();
      }
    } finally {
      setSavingFollow(false);
    }
  };

  const handleToggleFollowUp = async (id: string, status: string) => {
    const res = await fetch("/api/admin/crm/follow-ups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
      body: JSON.stringify({ id, status: status === "OPEN" ? "DONE" : "OPEN" }),
    });
    if (res.ok) await load();
  };

  const handleSendOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channel) return;
    setSending(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/admin/crm/customers/${encodeURIComponent(customerId)}/actions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
          body: JSON.stringify({
            channel,
            isMarketing,
            subject,
            message,
            couponCode: couponCode || undefined,
          }),
        }
      );
      const out = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: out.message || "Outreach blocked." });
        setChannel(null);
        return;
      }
      if (channel === "WHATSAPP" && out.whatsappUrl) {
        window.open(out.whatsappUrl, "_blank", "noopener,noreferrer");
      }
      setBanner({ type: "ok", text: `${channel} action logged.` });
      setChannel(null);
      await load();
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-[var(--admin-text-muted)]">
        Loading customer profile...
      </div>
    );
  }

  if (!data?.customer) {
    return (
      <div className="space-y-4">
        <Link href="/admin/customers" className="text-sm text-[var(--admin-accent-text)] hover:underline">
          Back to customers
        </Link>
        <AdminCard>
          <p className="text-sm text-[var(--admin-text-muted)]">Customer not found.</p>
        </AdminCard>
      </div>
    );
  }

  const c = data.customer;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/customers">
          <AdminButton type="button" variant="secondary" size="sm">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </AdminButton>
        </Link>
      </div>

      <AdminPageHeader
        title={c.name}
        subtitle={`${c.email} · ${c.phone} · ${[c.city, c.state].filter(Boolean).join(", ") || "India"}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <AdminButton
              type="button"
              size="sm"
              onClick={() => {
                setChannel("WHATSAPP");
                setIsMarketing(true);
                setMessage(`Hey ${c.name}, reaching out from District19.`);
              }}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </AdminButton>
            <AdminButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setChannel("EMAIL");
                setIsMarketing(true);
                setMessage(`Hey ${c.name}, thank you for shopping with District19.`);
              }}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </AdminButton>
            <AdminButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setChannel("COUPON");
                setIsMarketing(true);
                setCouponCode("");
                setMessage(`Hey ${c.name}, enjoy a special District19 offer on your next tee.`);
              }}
            >
              <TicketPercent className="w-3.5 h-3.5" />
              <span>Send coupon</span>
            </AdminButton>
          </div>
        }
      />

      {banner && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium ${
            banner.type === "ok"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
              : "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300"
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard label="Orders" value={c.orderCount || 0} />
        <AdminStatCard label="Total spent" value={formatCurrency(c.totalSpent || 0)} />
        <AdminStatCard label="Feedback" value={(data.feedbacks || []).length} />
        <AdminStatCard label="Coupons used" value={(data.couponsUsed || []).length} />
      </div>

      {/* Controls: Marketing Consent + Segment */}
      {c.customerType === "REGISTERED" && (
        <AdminCard title="Segment & consent">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AdminBadge tone={c.marketingOptIn ? "success" : "neutral"}>
                {c.marketingOptIn ? "Marketing opt-in" : "Marketing opted out"}
              </AdminBadge>
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleToggleOptIn(!c.marketingOptIn)}
              >
                {c.marketingOptIn ? "Set opted out" : "Set opted in"}
              </AdminButton>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--admin-text-muted)]">Segment:</span>
              <select
                value={c.manualSegment || ""}
                onChange={(e) => handleManualSegmentChange(e.target.value)}
                className={`${adminSelectClass} w-48`}
              >
                <option value="">Auto ({c.segment})</option>
                <option value="NEW">New</option>
                <option value="REPEAT">Repeat</option>
                <option value="VIP">VIP</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>
          {!c.marketingOptIn && (
            <p className="mt-3 text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Marketing outreach is blocked while customer is opted out.</span>
            </p>
          )}
        </AdminCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Orders */}
          <AdminCard title={`Orders (${(data.orders || []).length})`} noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className={adminThClass}>Order</th>
                    <th className={adminThClass}>Date</th>
                    <th className={adminThClass}>Total</th>
                    <th className={adminThClass}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.orders || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-sm text-[var(--admin-text-muted)]">
                        No orders yet.
                      </td>
                    </tr>
                  ) : (
                    data.orders.map((o: any) => (
                      <tr key={o.id}>
                        <td className={`${adminTdClass} font-medium`}>#{o.orderNumber}</td>
                        <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>
                          {formatDate(o.createdAt)}
                        </td>
                        <td className={`${adminTdClass} tabular-nums`}>{formatCurrency(o.total)}</td>
                        <td className={adminTdClass}>
                          <AdminBadge>{o.status}</AdminBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </AdminCard>

          {/* Activity Timeline */}
          <AdminCard title="Activity timeline">
            {(data.timeline || []).length === 0 ? (
              <p className="text-sm text-[var(--admin-text-muted)]">No activity recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {data.timeline.map((t: any) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-[var(--admin-text)]">{t.title}</div>
                      {t.detail && (
                        <div className="text-xs text-[var(--admin-text-muted)] mt-0.5">{t.detail}</div>
                      )}
                    </div>
                    <span className="text-xs text-[var(--admin-text-subtle)] whitespace-nowrap">
                      {formatDate(t.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </AdminCard>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Follow-ups */}
          <AdminCard title="Follow-ups">
            <form onSubmit={handleAddFollowUp} className="space-y-3 mb-4">
              <AdminField label="Task">
                <input
                  value={followTitle}
                  onChange={(e) => setFollowTitle(e.target.value)}
                  placeholder="e.g. Share oversized restock update"
                  className={adminInputClass}
                  required
                />
              </AdminField>
              <div className="grid grid-cols-2 gap-2">
                <AdminField label="Due date">
                  <input
                    type="date"
                    value={followDue}
                    onChange={(e) => setFollowDue(e.target.value)}
                    className={adminInputClass}
                    required
                  />
                </AdminField>
                <AdminField label="Assignee">
                  <input
                    value={followAssignee}
                    onChange={(e) => setFollowAssignee(e.target.value)}
                    className={adminInputClass}
                    required
                  />
                </AdminField>
              </div>
              <AdminButton type="submit" isLoading={savingFollow} className="w-full">
                Schedule follow-up
              </AdminButton>
            </form>

            <div className="space-y-2 border-t border-[var(--admin-border)] pt-3">
              {(data.followUps || []).map((f: any) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--admin-surface-2)] text-xs"
                >
                  <div>
                    <div
                      className={`font-medium ${
                        f.status === "DONE" ? "line-through text-[var(--admin-text-subtle)]" : ""
                      }`}
                    >
                      {f.title}
                    </div>
                    <div className="text-[var(--admin-text-muted)]">
                      Due {formatDate(f.dueDate)} · {f.assigneeName}
                    </div>
                  </div>
                  <AdminButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleToggleFollowUp(f.id, f.status)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{f.status === "OPEN" ? "Done" : "Reopen"}</span>
                  </AdminButton>
                </div>
              ))}
            </div>
          </AdminCard>

          {/* CRM Notes */}
          {c.customerType === "REGISTERED" && (
            <AdminCard title="Notes">
              <form onSubmit={handleAddNote} className="space-y-3 mb-4">
                <textarea
                  rows={2}
                  placeholder="Add an internal note..."
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  className={adminTextareaClass}
                  required
                />
                <AdminButton type="submit" variant="secondary" isLoading={savingNote}>
                  Save note
                </AdminButton>
              </form>
              <div className="space-y-2">
                {(data.notes || []).map((n: any) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] text-xs"
                  >
                    <div className="text-[var(--admin-text)]">{n.body}</div>
                    <div className="text-[var(--admin-text-subtle)] mt-1">
                      {n.authorName} · {formatDate(n.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            </AdminCard>
          )}
        </div>
      </div>

      <Modal
        isOpen={Boolean(channel)}
        onClose={() => setChannel(null)}
        title={`${channel || ""} action`}
      >
        <form onSubmit={handleSendOutreach} className="space-y-4">
          {channel === "COUPON" && (
            <AdminField label="Coupon code">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="VIP10"
                className={adminInputClass}
                required
              />
            </AdminField>
          )}
          {channel === "EMAIL" && (
            <AdminField label="Subject">
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className={adminInputClass}
              />
            </AdminField>
          )}
          <AdminField label="Message">
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={adminTextareaClass}
              required
            />
          </AdminField>
          <label className="flex items-center gap-2 text-xs text-[var(--admin-text-muted)]">
            <input
              type="checkbox"
              checked={isMarketing}
              onChange={(e) => setIsMarketing(e.target.checked)}
              disabled={channel === "COUPON"}
              className="w-4 h-4 accent-amber-400"
            />
            <span>Marketing message (enforces customer opt-in)</span>
          </label>
          <AdminButton type="submit" isLoading={sending} className="w-full">
            Confirm outreach
          </AdminButton>
        </form>
      </Modal>
    </div>
  );
}
