"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  ExternalLink,
  SlidersHorizontal,
  UserPlus,
  MessageSquare,
  Mail,
  TicketPercent,
  CalendarPlus,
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

const SEGMENT_TONE: Record<string, "info" | "success" | "warning" | "neutral"> = {
  VIP: "warning",
  REPEAT: "success",
  NEW: "info",
  INACTIVE: "neutral",
};

const SEGMENT_LABEL: Record<string, string> = {
  NEW: "New",
  REPEAT: "Repeat",
  VIP: "VIP",
  INACTIVE: "Inactive",
};

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [segmentCounts, setSegmentCounts] = useState({ NEW: 0, REPEAT: 0, VIP: 0, INACTIVE: 0 });
  const [rules, setRules] = useState({
    vipMinSpent: 10000,
    vipMinOrders: 5,
    repeatMinOrders: 2,
    inactiveDays: 90,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<"ALL" | "NEW" | "REPEAT" | "VIP" | "INACTIVE">("ALL");
  const [optInFilter, setOptInFilter] = useState<"ALL" | "YES" | "NO">("ALL");

  const [selected, setSelected] = useState<any | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Follow-up quick add in right card
  const [followUpNote, setFollowUpNote] = useState("");
  const [followUpDue, setFollowUpDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [actionBanner, setActionBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Edit Rules Modal
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [draftRules, setDraftRules] = useState(rules);
  const [savingRules, setSavingRules] = useState(false);

  // Add Customer Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    state: "",
    marketingOptIn: true,
    manualSegment: "",
  });
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  // Quick Outreach Modal (WhatsApp / Email / Coupon)
  const [outreachChannel, setOutreachChannel] = useState<"WHATSAPP" | "EMAIL" | "COUPON" | null>(null);
  const [outreachSubject, setOutreachSubject] = useState("");
  const [outreachMessage, setOutreachMessage] = useState("");
  const [outreachCoupon, setOutreachCoupon] = useState("");
  const [outreachMarketing, setOutreachMarketing] = useState(true);
  const [sendingOutreach, setSendingOutreach] = useState(false);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (segmentFilter !== "ALL") params.set("segment", segmentFilter);
      if (optInFilter !== "ALL") params.set("optIn", optInFilter);
      const res = await fetch(`/api/admin/crm/customers?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.customers)) {
        setCustomers(data.customers);
        if (data.segmentCounts) setSegmentCounts(data.segmentCounts);
        if (data.rules) {
          setRules(data.rules);
          setDraftRules(data.rules);
        }
        if (data.customers.length > 0 && !selected) {
          setSelected(data.customers[0]);
        } else if (selected) {
          const updatedSel = data.customers.find((c: any) => c.id === selected.id);
          if (updatedSel) setSelected(updatedSel);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segmentFilter, optInFilter]);

  useEffect(() => {
    if (!selected?.id) {
      setSelectedDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    fetch(`/api/admin/crm/customers/${encodeURIComponent(selected.id)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setSelectedDetail(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    setActionBanner(null);
    try {
      const res = await fetch("/api/admin/crm/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify(draftRules),
      });
      if (res.ok) {
        setRulesModalOpen(false);
        setActionBanner({ type: "ok", text: "Segment rules updated." });
        await loadCustomers();
      }
    } finally {
      setSavingRules(false);
    }
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCustomer(true);
    setActionBanner(null);
    try {
      const res = await fetch("/api/admin/crm/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          ...newCustomer,
          manualSegment: newCustomer.manualSegment || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAddOpen(false);
        setNewCustomer({
          name: "",
          email: "",
          phone: "",
          city: "",
          state: "",
          marketingOptIn: true,
          manualSegment: "",
        });
        setActionBanner({ type: "ok", text: `Customer ${data.customer?.name} added.` });
        await loadCustomers();
      } else {
        setActionBanner({ type: "err", text: data.message || "Failed to add customer." });
      }
    } finally {
      setCreatingCustomer(false);
    }
  };

  const handleQuickFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !followUpNote.trim()) return;
    setSavingFollowUp(true);
    setActionBanner(null);
    try {
      const res = await fetch("/api/admin/crm/follow-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          userId: selected.id,
          customerName: selected.name,
          customerEmail: selected.email !== "N/A" ? selected.email : null,
          customerPhone: selected.phone !== "N/A" ? selected.phone : null,
          title: followUpNote.trim(),
          dueDate: followUpDue,
          assigneeName: "Admin",
        }),
      });
      if (res.ok) {
        setFollowUpNote("");
        setActionBanner({ type: "ok", text: `Follow-up scheduled for ${selected.name}.` });
        const d = await fetch(`/api/admin/crm/customers/${encodeURIComponent(selected.id)}`, {
          cache: "no-store",
        }).then((r) => (r.ok ? r.json() : null));
        if (d) setSelectedDetail(d);
      }
    } finally {
      setSavingFollowUp(false);
    }
  };

  const openOutreachModal = (channel: "WHATSAPP" | "EMAIL" | "COUPON") => {
    if (!selected) return;
    setOutreachChannel(channel);
    setOutreachMarketing(true);
    setOutreachSubject(
      channel === "COUPON"
        ? `A special District19 offer for you, ${selected.name}`
        : "Update from District19"
    );
    setOutreachCoupon("");
    setOutreachMessage(
      channel === "COUPON"
        ? `Hey ${selected.name}, enjoy a special reward on our latest drop at District19!`
        : `Hi ${selected.name}, checking in from District19 Streetwear.`
    );
  };

  const handleSendOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !outreachChannel) return;
    setSendingOutreach(true);
    setActionBanner(null);
    try {
      const res = await fetch(`/api/admin/crm/customers/${encodeURIComponent(selected.id)}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          channel: outreachChannel,
          isMarketing: outreachMarketing,
          subject: outreachSubject,
          message: outreachMessage,
          couponCode: outreachCoupon || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionBanner({
          type: "err",
          text: data.message || "Outreach action blocked.",
        });
        setOutreachChannel(null);
        return;
      }
      if (outreachChannel === "WHATSAPP" && data.whatsappUrl) {
        window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
      }
      setActionBanner({
        type: "ok",
        text:
          outreachChannel === "EMAIL"
            ? data.emailDispatched
              ? `Email sent to ${selected.email}.`
              : `Email logged for ${selected.email} (SMTP not configured on this host).`
            : outreachChannel === "COUPON"
              ? `Coupon outreach logged for ${selected.name}.`
              : `WhatsApp message opened & logged for ${selected.name}.`,
      });
      setOutreachChannel(null);
      const d = await fetch(`/api/admin/crm/customers/${encodeURIComponent(selected.id)}`, {
        cache: "no-store",
      }).then((r) => (r.ok ? r.json() : null));
      if (d) setSelectedDetail(d);
    } finally {
      setSendingOutreach(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Customers"
        subtitle="Manage customer segments, order history, marketing consent, and scheduled follow-ups."
        actions={
          <>
            <AdminButton type="button" variant="secondary" onClick={() => setRulesModalOpen(true)}>
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Edit rules</span>
            </AdminButton>
            <AdminButton type="button" onClick={() => setAddOpen(true)}>
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add customer</span>
            </AdminButton>
          </>
        }
      />

      {actionBanner && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium ${
            actionBanner.type === "ok"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
              : "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300"
          }`}
        >
          {actionBanner.text}
        </div>
      )}

      {/* 4 Segment Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setSegmentFilter(segmentFilter === "NEW" ? "ALL" : "NEW")}
          className={`text-left rounded-xl transition-all ${
            segmentFilter === "NEW" ? "ring-2 ring-[var(--admin-accent)]" : ""
          }`}
        >
          <AdminStatCard
            label="New"
            value={segmentCounts.NEW}
            hint={`<= ${Math.max(1, rules.repeatMinOrders - 1)} order`}
          />
        </button>
        <button
          type="button"
          onClick={() => setSegmentFilter(segmentFilter === "REPEAT" ? "ALL" : "REPEAT")}
          className={`text-left rounded-xl transition-all ${
            segmentFilter === "REPEAT" ? "ring-2 ring-[var(--admin-accent)]" : ""
          }`}
        >
          <AdminStatCard
            label="Repeat"
            value={segmentCounts.REPEAT}
            hint={`${rules.repeatMinOrders}+ orders`}
          />
        </button>
        <button
          type="button"
          onClick={() => setSegmentFilter(segmentFilter === "VIP" ? "ALL" : "VIP")}
          className={`text-left rounded-xl transition-all ${
            segmentFilter === "VIP" ? "ring-2 ring-[var(--admin-accent)]" : ""
          }`}
        >
          <AdminStatCard
            label="VIP"
            value={segmentCounts.VIP}
            hint={`₹${rules.vipMinSpent.toLocaleString("en-IN")}+ or ${rules.vipMinOrders}+ orders`}
          />
        </button>
        <button
          type="button"
          onClick={() => setSegmentFilter(segmentFilter === "INACTIVE" ? "ALL" : "INACTIVE")}
          className={`text-left rounded-xl transition-all ${
            segmentFilter === "INACTIVE" ? "ring-2 ring-[var(--admin-accent)]" : ""
          }`}
        >
          <AdminStatCard
            label={`Inactive ${rules.inactiveDays} days`}
            value={segmentCounts.INACTIVE}
            hint={`No order in ${rules.inactiveDays}d`}
          />
        </button>
      </div>

      {/* Filter & Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, email, phone, or city"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadCustomers()}
              className={`${adminInputClass} pl-9`}
            />
          </div>
          <AdminButton type="button" variant="secondary" onClick={loadCustomers}>
            Search
          </AdminButton>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by segment"
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value as any)}
            className={`${adminSelectClass} !w-auto min-w-[150px]`}
          >
            <option value="ALL">All segments</option>
            <option value="NEW">New</option>
            <option value="REPEAT">Repeat</option>
            <option value="VIP">VIP</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <select
            aria-label="Filter by marketing consent"
            value={optInFilter}
            onChange={(e) => setOptInFilter(e.target.value as any)}
            className={`${adminSelectClass} !w-auto min-w-[140px]`}
          >
            <option value="ALL">All consent</option>
            <option value="YES">Opted in</option>
            <option value="NO">Opted out</option>
          </select>
        </div>
      </div>

      {/* Main Split: Customers Table + Selected Profile Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <AdminCard title={`Customers (${customers.length})`} noPadding className="lg:col-span-7">
          {loading ? (
            <div className="p-8 text-center text-sm text-[var(--admin-text-muted)]">
              Loading customers...
            </div>
          ) : customers.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--admin-text-muted)]">
              No customers match the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className={adminThClass}>Name</th>
                    <th className={adminThClass}>Segment</th>
                    <th className={adminThClass}>Orders</th>
                    <th className={adminThClass}>Spent</th>
                    <th className={adminThClass}>Last order</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => {
                    const isSelected = selected?.id === c.id;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => setSelected(c)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[var(--admin-accent-soft)]"
                            : "hover:bg-[var(--admin-surface-2)]"
                        }`}
                      >
                        <td className={adminTdClass}>
                          <div className="font-medium text-[var(--admin-text)]">{c.name}</div>
                          <div className="text-xs text-[var(--admin-text-subtle)]">{c.email}</div>
                        </td>
                        <td className={adminTdClass}>
                          <AdminBadge tone={SEGMENT_TONE[c.segment] || "neutral"}>
                            {SEGMENT_LABEL[c.segment] || c.segment}
                          </AdminBadge>
                        </td>
                        <td className={`${adminTdClass} tabular-nums`}>{c.orderCount || 0}</td>
                        <td className={`${adminTdClass} tabular-nums font-medium`}>
                          {formatCurrency(c.totalSpent || 0)}
                        </td>
                        <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>
                          {c.lastOrderDate ? formatDate(c.lastOrderDate) : "Never"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>

        {/* Right Customer Detail Card (Screenshot 2) */}
        <AdminCard className="lg:col-span-5">
          {!selected ? (
            <div className="py-12 text-center text-sm text-[var(--admin-text-muted)]">
              Select a customer to view history and schedule a follow-up.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[var(--admin-text)]">
                    {selected.name}
                  </h2>
                  <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
                    {[selected.city, selected.state].filter(Boolean).join(", ") || "India"} ·{" "}
                    {SEGMENT_LABEL[selected.segment] || selected.segment}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <AdminBadge tone={selected.marketingOptIn ? "success" : "neutral"}>
                    {selected.marketingOptIn ? "Marketing opt-in" : "Opted out"}
                  </AdminBadge>
                  <Link
                    href={`/admin/customers/${encodeURIComponent(selected.id)}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--admin-accent-text)] hover:underline"
                  >
                    <span>Profile</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              {!selected.marketingOptIn && (
                <div className="p-2.5 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] text-xs text-[var(--admin-text-muted)] flex items-center gap-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Marketing blasts & coupons blocked unless opted in.</span>
                </div>
              )}

              {/* Actions Row (WhatsApp yellow button, Email, Send coupon) */}
              <div className="flex flex-wrap gap-2">
                <AdminButton
                  type="button"
                  size="sm"
                  onClick={() => openOutreachModal("WHATSAPP")}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </AdminButton>
                <AdminButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => openOutreachModal("EMAIL")}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </AdminButton>
                <AdminButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => openOutreachModal("COUPON")}
                >
                  <TicketPercent className="w-3.5 h-3.5" />
                  <span>Send coupon</span>
                </AdminButton>
              </div>

              {/* History Table */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[var(--admin-text)]">History</h3>
                <div className="rounded-lg border border-[var(--admin-border)] overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-[var(--admin-surface-2)]">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium text-[var(--admin-text-muted)]">
                          When
                        </th>
                        <th className="px-3 py-2 text-left font-medium text-[var(--admin-text-muted)]">
                          Activity
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)]">
                      {detailLoading ? (
                        <tr>
                          <td colSpan={2} className="px-3 py-4 text-center text-[var(--admin-text-muted)]">
                            Loading activity...
                          </td>
                        </tr>
                      ) : !selectedDetail?.timeline?.length ? (
                        <tr>
                          <td colSpan={2} className="px-3 py-4 text-center text-[var(--admin-text-muted)]">
                            No recorded activity yet.
                          </td>
                        </tr>
                      ) : (
                        selectedDetail.timeline.slice(0, 5).map((item: any) => (
                          <tr key={item.id}>
                            <td className="px-3 py-2 text-[var(--admin-text-muted)] whitespace-nowrap">
                              {formatDate(item.timestamp)}
                            </td>
                            <td className="px-3 py-2 text-[var(--admin-text)]">
                              <div className="font-medium">{item.title}</div>
                              {item.detail && (
                                <div className="text-[11px] text-[var(--admin-text-subtle)] truncate max-w-[230px]">
                                  {item.detail}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Next follow-up form */}
              <form onSubmit={handleQuickFollowUp} className="space-y-3 pt-2 border-t border-[var(--admin-border)]">
                <h3 className="text-xs font-semibold text-[var(--admin-text)]">Next follow-up</h3>
                <AdminField label="Note">
                  <textarea
                    rows={2}
                    placeholder="Tell her about the new drop..."
                    value={followUpNote}
                    onChange={(e) => setFollowUpNote(e.target.value)}
                    className={adminTextareaClass}
                    required
                  />
                </AdminField>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={followUpDue}
                    onChange={(e) => setFollowUpDue(e.target.value)}
                    className={`${adminInputClass} w-auto`}
                    required
                  />
                  <AdminButton type="submit" variant="secondary" isLoading={savingFollowUp}>
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Add follow-up</span>
                  </AdminButton>
                </div>
              </form>
            </div>
          )}
        </AdminCard>
      </div>

      {/* Edit Segment Rules Modal */}
      <Modal
        isOpen={rulesModalOpen}
        onClose={() => setRulesModalOpen(false)}
        title="Edit segment rules"
      >
        <form onSubmit={handleSaveRules} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AdminField label="VIP minimum spend (₹)">
              <input
                type="number"
                min={0}
                value={draftRules.vipMinSpent}
                onChange={(e) =>
                  setDraftRules((prev) => ({ ...prev, vipMinSpent: Number(e.target.value) }))
                }
                className={adminInputClass}
                required
              />
            </AdminField>
            <AdminField label="VIP minimum orders">
              <input
                type="number"
                min={1}
                value={draftRules.vipMinOrders}
                onChange={(e) =>
                  setDraftRules((prev) => ({ ...prev, vipMinOrders: Number(e.target.value) }))
                }
                className={adminInputClass}
                required
              />
            </AdminField>
            <AdminField label="Repeat minimum orders">
              <input
                type="number"
                min={1}
                value={draftRules.repeatMinOrders}
                onChange={(e) =>
                  setDraftRules((prev) => ({ ...prev, repeatMinOrders: Number(e.target.value) }))
                }
                className={adminInputClass}
                required
              />
            </AdminField>
            <AdminField label="Inactive after (days)">
              <input
                type="number"
                min={1}
                value={draftRules.inactiveDays}
                onChange={(e) =>
                  setDraftRules((prev) => ({ ...prev, inactiveDays: Number(e.target.value) }))
                }
                className={adminInputClass}
                required
              />
            </AdminField>
          </div>
          <AdminButton type="submit" isLoading={savingRules} className="w-full">
            Save segment rules
          </AdminButton>
        </form>
      </Modal>

      {/* Add Customer Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add customer">
        <form onSubmit={handleAddCustomer} className="space-y-4">
          <AdminField label="Full name">
            <input
              value={newCustomer.name}
              onChange={(e) => setNewCustomer((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Asha R."
              className={adminInputClass}
              required
            />
          </AdminField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AdminField label="Email">
              <input
                type="email"
                value={newCustomer.email}
                onChange={(e) => setNewCustomer((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="customer@example.com"
                className={adminInputClass}
                required
              />
            </AdminField>
            <AdminField label="Phone">
              <input
                value={newCustomer.phone}
                onChange={(e) => setNewCustomer((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className={adminInputClass}
              />
            </AdminField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AdminField label="City">
              <input
                value={newCustomer.city}
                onChange={(e) => setNewCustomer((prev) => ({ ...prev, city: e.target.value }))}
                placeholder="Chennai"
                className={adminInputClass}
              />
            </AdminField>
            <AdminField label="State">
              <input
                value={newCustomer.state}
                onChange={(e) => setNewCustomer((prev) => ({ ...prev, state: e.target.value }))}
                placeholder="Tamil Nadu"
                className={adminInputClass}
              />
            </AdminField>
          </div>
          <AdminField label="Segment override (optional)">
            <select
              value={newCustomer.manualSegment}
              onChange={(e) => setNewCustomer((prev) => ({ ...prev, manualSegment: e.target.value }))}
              className={adminSelectClass}
            >
              <option value="">Automatic by rules</option>
              <option value="NEW">New</option>
              <option value="REPEAT">Repeat</option>
              <option value="VIP">VIP</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </AdminField>
          <label className="flex items-center gap-2.5 text-xs text-[var(--admin-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={newCustomer.marketingOptIn}
              onChange={(e) =>
                setNewCustomer((prev) => ({ ...prev, marketingOptIn: e.target.checked }))
              }
              className="w-4 h-4 accent-amber-400"
            />
            <span>Customer opted in to marketing messages & offers</span>
          </label>
          <AdminButton type="submit" isLoading={creatingCustomer} className="w-full">
            Save customer
          </AdminButton>
        </form>
      </Modal>

      {/* Outreach Modal (WhatsApp / Email / Send coupon) */}
      <Modal
        isOpen={Boolean(outreachChannel)}
        onClose={() => setOutreachChannel(null)}
        title={
          outreachChannel === "WHATSAPP"
            ? `WhatsApp ${selected?.name || ""}`
            : outreachChannel === "COUPON"
              ? `Send coupon to ${selected?.name || ""}`
              : `Email ${selected?.name || ""}`
        }
      >
        <form onSubmit={handleSendOutreach} className="space-y-4">
          {outreachChannel === "COUPON" && (
            <AdminField label="Active coupon code">
              <input
                value={outreachCoupon}
                onChange={(e) => setOutreachCoupon(e.target.value.toUpperCase())}
                placeholder="e.g. VIP10"
                className={adminInputClass}
                required
              />
            </AdminField>
          )}
          {outreachChannel === "EMAIL" && (
            <AdminField label="Subject">
              <input
                value={outreachSubject}
                onChange={(e) => setOutreachSubject(e.target.value)}
                className={adminInputClass}
              />
            </AdminField>
          )}
          <AdminField label="Message">
            <textarea
              rows={3}
              value={outreachMessage}
              onChange={(e) => setOutreachMessage(e.target.value)}
              className={adminTextareaClass}
              required
            />
          </AdminField>
          <label className="flex items-center gap-2 text-xs text-[var(--admin-text-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={outreachMarketing}
              onChange={(e) => setOutreachMarketing(e.target.checked)}
              disabled={outreachChannel === "COUPON"}
              className="w-4 h-4 accent-amber-400"
            />
            <span>Marketing message (enforces customer opt-in)</span>
          </label>
          <AdminButton type="submit" isLoading={sendingOutreach} className="w-full">
            {outreachChannel === "WHATSAPP"
              ? "Log & open WhatsApp"
              : outreachChannel === "COUPON"
                ? "Send & log coupon"
                : "Send & log email"}
          </AdminButton>
        </form>
      </Modal>
    </div>
  );
}
