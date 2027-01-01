"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Mail, MessageSquare, Search, Send, CheckCircle2, RefreshCw } from "lucide-react";
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminPageHeader,
  adminInputClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";

interface SupportMessageItem {
  id: string;
  ticketNumber: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: string;
  replyText: string | null;
  repliedAt: string | null;
  repliedByEmail: string | null;
  createdAt: string;
}

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<SupportMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "UNREAD" | "READ" | "REPLIED">("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadMessages = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/messages", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const rows: SupportMessageItem[] = data.messages || [];
        setMessages(rows);
        if (!selectedId && rows.length > 0) {
          setSelectedId(rows[0].id);
          setReplyDraft(rows[0].replyText || "");
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMessages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#+/, "");
    return messages.filter((m) => {
      if (filterStatus !== "ALL" && m.status !== filterStatus) return false;
      if (!q) return true;
      return (
        (m.ticketNumber || "").toLowerCase().includes(q) ||
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q)
      );
    });
  }, [messages, filterStatus, search]);

  const selected = useMemo(
    () => messages.find((m) => m.id === selectedId) || filtered[0] || null,
    [messages, selectedId, filtered]
  );

  const selectMessage = (item: SupportMessageItem) => {
    setSelectedId(item.id);
    setReplyDraft(item.replyText || "");
    setFeedback(null);
    if (item.status === "UNREAD") {
      void updateStatus(item.id, "READ");
    }
  };

  const updateStatus = async (id: string, status: "UNREAD" | "READ" | "REPLIED") => {
    const res = await fetch("/api/admin/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) => prev.map((m) => (m.id === id ? data.messageItem : m)));
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyDraft.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          id: selected.id,
          status: "REPLIED",
          replyText: replyDraft.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.message || "Failed to send reply." });
        return;
      }
      setMessages((prev) => prev.map((m) => (m.id === selected.id ? data.messageItem : m)));
      setFeedback({
        type: "success",
        text: data.emailQueued
          ? "Reply saved and queued for email delivery."
          : "Reply saved on ticket.",
      });
    } catch {
      setFeedback({ type: "error", text: "Network error sending reply." });
    } finally {
      setSaving(false);
    }
  };

  const statusTone = (status: string): "warning" | "success" | "neutral" => {
    if (status === "UNREAD") return "warning";
    if (status === "REPLIED") return "success";
    return "neutral";
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Customer queries"
        subtitle="View support tickets and send email replies directly to customers."
        actions={
          <AdminButton variant="secondary" onClick={() => void loadMessages()} isLoading={loading}>
            <RefreshCw className="w-4 h-4" />
            Refresh
          </AdminButton>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {(["ALL", "UNREAD", "READ", "REPLIED"] as const).map((st) => (
            <AdminButton
              key={st}
              variant={filterStatus === st ? "primary" : "secondary"}
              onClick={() => setFilterStatus(st)}
            >
              {st === "ALL" ? `All (${messages.length})` : st.charAt(0) + st.slice(1).toLowerCase()}
            </AdminButton>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[var(--admin-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket, email, name..."
            className={`${adminInputClass} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <AdminCard>
          <div className="py-12 text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-[var(--admin-text-muted)] mx-auto" />
            <p className="text-sm font-semibold text-[var(--admin-text)]">No customer queries found</p>
            <p className="text-xs text-[var(--admin-text-muted)]">
              Support inquiries submitted on the Contact Us page will appear here with ticket numbers.
            </p>
          </div>
        </AdminCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <AdminCard className="lg:col-span-5 max-h-[680px] overflow-y-auto">
            <div className="space-y-2">
              {filtered.map((item) => {
                const active = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectMessage(item)}
                    className={`w-full text-left p-4 rounded-lg border transition-colors ${
                      active
                        ? "bg-[#2A220A] border-amber-400/50"
                        : "bg-[var(--admin-surface-2)] border-[var(--admin-border)] hover:border-neutral-600"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-amber-400">
                        #{item.ticketNumber || item.id.slice(-6).toUpperCase()}
                      </span>
                      <AdminBadge tone={statusTone(item.status)}>
                        {item.status.charAt(0) + item.status.slice(1).toLowerCase()}
                      </AdminBadge>
                    </div>
                    <p className="text-sm font-semibold text-[var(--admin-text)] line-clamp-1">
                      {item.subject}
                    </p>
                    <p className="text-xs text-[var(--admin-text-muted)] mt-1">
                      {item.fullName} · {item.email}
                    </p>
                  </button>
                );
              })}
            </div>
          </AdminCard>

          <AdminCard className="lg:col-span-7">
            {selected ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--admin-border)] pb-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-semibold text-amber-400">
                        Ticket #{selected.ticketNumber || selected.id.slice(-6).toUpperCase()}
                      </span>
                      <AdminBadge tone={statusTone(selected.status)}>{selected.status}</AdminBadge>
                    </div>
                    <h2 className="text-lg font-bold text-[var(--admin-text)] mt-1">
                      {selected.subject}
                    </h2>
                    <p className="text-xs text-[var(--admin-text-muted)] mt-1">
                      From {selected.fullName} ({selected.email})
                      {selected.phone ? ` · ${selected.phone}` : ""} ·{" "}
                      {new Date(selected.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] space-y-1.5">
                  <span className="text-xs font-medium text-[var(--admin-text-muted)] block">
                    Customer question
                  </span>
                  <p className="text-sm text-[var(--admin-text)] whitespace-pre-line leading-relaxed">
                    {selected.message}
                  </p>
                </div>

                {feedback && (
                  <div
                    className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                      feedback.type === "success"
                        ? "bg-emerald-950/50 border-emerald-700/60 text-emerald-300"
                        : "bg-red-950/50 border-red-700/60 text-red-300"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{feedback.text}</span>
                  </div>
                )}

                <form onSubmit={handleSendReply} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--admin-text-muted)] mb-1.5">
                      Reply to customer (emails #{selected.ticketNumber || "ticket"} automatically)
                    </label>
                    <textarea
                      rows={5}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder="Write a helpful response..."
                      className={adminTextareaClass}
                      required
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[var(--admin-text-muted)] flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" />
                      {selected.repliedAt
                        ? `Last replied ${new Date(selected.repliedAt).toLocaleString()}${
                            selected.repliedByEmail ? ` by ${selected.repliedByEmail}` : ""
                          }`
                        : "No reply sent yet"}
                    </span>
                    <AdminButton type="submit" isLoading={saving} disabled={!replyDraft.trim()}>
                      <Send className="w-4 h-4" />
                      {selected.replyText ? "Update & email reply" : "Send reply"}
                    </AdminButton>
                  </div>
                </form>
              </div>
            ) : (
              <p className="text-sm text-[var(--admin-text-muted)]">Select a ticket to view details.</p>
            )}
          </AdminCard>
        </div>
      )}
    </div>
  );
}
