"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Mail,
  RefreshCw,
  Send,
  Search,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from "lucide-react";
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminPageHeader,
  AdminStatCard,
  adminInputClass,
  adminSelectClass,
  adminTdClass,
  adminThClass,
} from "@/components/admin/AdminUI";

interface EmailJobItem {
  id: string;
  type: string;
  category: string;
  priority: number;
  recipient: string;
  subject: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string;
  sentAt: string | null;
  provider: string;
  providerMessageId: string | null;
  lastError: string | null;
  relatedEntity: string | null;
  relatedEntityId: string | null;
  createdAt: string;
}

const NON_RESENDABLE = new Set(["PASSWORD_RESET", "EMAIL_VERIFICATION"]);

export default function AdminEmailsPage() {
  const [jobs, setJobs] = useState<EmailJobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [dailyCap, setDailyCap] = useState(450);
  const [reservedSlots, setReservedSlots] = useState(50);
  const [sentToday, setSentToday] = useState(0);
  const [smtpConfigured, setSmtpConfigured] = useState(true);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [testRecipient, setTestRecipient] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [draining, setDraining] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (typeFilter !== "ALL") qs.set("type", typeFilter);
      if (search.trim()) qs.set("q", search.trim());

      const res = await fetch(`/api/admin/emails?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs || []);
        setDailyCap(data.dailyCap ?? 450);
        setReservedSlots(data.reservedCriticalSlots ?? 50);
        setSentToday(data.sentToday ?? 0);
        setSmtpConfigured(Boolean(data.smtpConfigured));
        setCounts(data.countsByStatus || {});
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, search]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          action: "test_email",
          recipient: testRecipient.trim() || undefined,
        }),
      });
      const data = await res.json();
      setFeedback({
        type: res.ok && data.success ? "success" : "error",
        text: data.message || (res.ok ? "Test email sent." : "Failed to send test email."),
      });
      void loadLogs();
    } catch {
      setFeedback({ type: "error", text: "Network error sending test email." });
    } finally {
      setSendingTest(false);
    }
  };

  const handleResend = async (jobId: string) => {
    setResendingId(jobId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({ action: "resend", jobId }),
      });
      const data = await res.json();
      setFeedback({
        type: res.ok && data.success ? "success" : "error",
        text: data.message || "Resend processed.",
      });
      void loadLogs();
    } catch {
      setFeedback({ type: "error", text: "Failed to trigger resend." });
    } finally {
      setResendingId(null);
    }
  };

  const handleDrain = async () => {
    setDraining(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({ action: "drain" }),
      });
      const data = await res.json();
      setFeedback({
        type: res.ok ? "success" : "error",
        text: data.message || "Queue processed.",
      });
      void loadLogs();
    } catch {
      setFeedback({ type: "error", text: "Failed to process queue." });
    } finally {
      setDraining(false);
    }
  };

  const statusTone = (status: string): "success" | "warning" | "danger" | "neutral" => {
    if (status === "SENT") return "success";
    if (status === "FAILED") return "danger";
    if (status === "PENDING" || status === "PROCESSING" || status === "DEFERRED_CAP") return "warning";
    return "neutral";
  };

  const quotaPct = dailyCap > 0 ? Math.min(100, Math.round((sentToday / dailyCap) * 100)) : 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Email notifications"
        subtitle="Monitor transactional and campaign delivery, daily Gmail quota protection, retries, and test emails."
        actions={
          <div className="flex flex-wrap gap-2">
            <AdminButton variant="secondary" onClick={handleDrain} isLoading={draining}>
              <Clock className="w-4 h-4" />
              Process queue now
            </AdminButton>
            <AdminButton variant="secondary" onClick={() => void loadLogs()} isLoading={loading}>
              <RefreshCw className="w-4 h-4" />
              Refresh
            </AdminButton>
          </div>
        }
      />

      {!smtpConfigured && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-950/30 text-amber-300 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            Gmail SMTP credentials (<code className="text-amber-200">SMTP_USER</code> and{" "}
            <code className="text-amber-200">SMTP_PASS</code>) are not configured in this environment. Jobs will queue safely and wait until SMTP credentials are active.
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-950/40 border-emerald-700/60 text-emerald-300"
              : "bg-red-950/40 border-red-700/60 text-red-300"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label="Sent today (UTC)"
          value={`${sentToday} / ${dailyCap}`}
          hint={`${quotaPct}% used · ${reservedSlots} slots reserved for orders & resets`}
        />
        <AdminStatCard
          label="Total sent"
          value={String(counts.SENT || 0)}
          hint="Delivered via Gmail SMTP"
        />
        <AdminStatCard
          label="Pending / Deferred"
          value={String((counts.PENDING || 0) + (counts.DEFERRED_CAP || 0))}
          hint={`${counts.DEFERRED_CAP || 0} deferred by daily cap`}
        />
        <AdminStatCard
          label="Failed (after retries)"
          value={String(counts.FAILED || 0)}
          hint="Up to 3 automatic retries (+1m, +5m, +15m)"
        />
      </div>

      {/* Send Test Email Card */}
      <AdminCard
        title="Send test email"
        subtitle="Verifies STARTTLS on smtp.gmail.com:587 using your Gmail App Password. Leave blank to send to your signed-in admin email."
      >
        <form onSubmit={handleSendTest} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="flex-1">
            <input
              type="email"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="Recipient email (optional — defaults to your admin email)"
              className={adminInputClass}
            />
          </div>
          <AdminButton type="submit" isLoading={sendingTest}>
            <Send className="w-4 h-4" />
            Send test email
          </AdminButton>
        </form>
      </AdminCard>

      {/* Filters & Logs */}
      <AdminCard>
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="flex flex-wrap gap-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`${adminSelectClass} !w-44`}
              >
                <option value="ALL">All statuses</option>
                <option value="SENT">Sent</option>
                <option value="PENDING">Pending / Retrying</option>
                <option value="DEFERRED_CAP">Deferred (Daily cap)</option>
                <option value="FAILED">Failed</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className={`${adminSelectClass} !w-52`}
              >
                <option value="ALL">All email types</option>
                <option value="WELCOME">Welcome</option>
                <option value="PASSWORD_RESET">Password reset</option>
                <option value="ORDER_PLACED">Order confirmed</option>
                <option value="ORDER_STATUS">Order status</option>
                <option value="ORDER_CANCELLED">Order cancelled</option>
                <option value="REFUND_COMPLETED">Refund completed</option>
                <option value="PAYMENT_FAILED">Payment failed</option>
                <option value="QUERY_RECEIVED">Query received</option>
                <option value="QUERY_REPLY">Query reply</option>
                <option value="NEW_ARRIVAL">New arrivals</option>
                <option value="TEST">Test email</option>
              </select>
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-[var(--admin-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search recipient, subject..."
                className={`${adminInputClass} pl-9`}
              />
            </div>
          </div>

          {jobs.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Mail className="w-8 h-8 text-[var(--admin-text-muted)] mx-auto" />
              <p className="text-sm font-semibold text-[var(--admin-text)]">No email logs matching filter</p>
              <p className="text-xs text-[var(--admin-text-muted)]">
                Transactional and campaign email delivery logs will appear here as events trigger.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className={adminThClass}>Type & Priority</th>
                    <th className={adminThClass}>Recipient & Subject</th>
                    <th className={adminThClass}>Status</th>
                    <th className={adminThClass}>Attempts</th>
                    <th className={adminThClass}>Time</th>
                    <th className={`${adminThClass} text-right`}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => (
                    <tr key={job.id} className="hover:bg-[var(--admin-surface-2)]/60">
                      <td className={`${adminTdClass} align-top`}>
                        <div className="font-semibold text-[var(--admin-text)] text-xs">
                          {job.type.replace(/_/g, " ")}
                        </div>
                        <div className="text-[11px] text-[var(--admin-text-muted)] mt-0.5">
                          {job.priority === 1
                            ? "P1 · Auth"
                            : job.priority === 3
                              ? "P3 · Marketing"
                              : "P2 · Transactional"}
                        </div>
                      </td>
                      <td className={`${adminTdClass} align-top max-w-sm`}>
                        <div className="text-xs font-medium text-[var(--admin-text)] truncate">
                          {job.recipient}
                        </div>
                        <div className="text-xs text-[var(--admin-text-muted)] truncate mt-0.5">
                          {job.subject}
                        </div>
                        {job.lastError && (
                          <div className="text-[11px] text-red-400 mt-1 line-clamp-2">
                            {job.lastError}
                          </div>
                        )}
                      </td>
                      <td className={`${adminTdClass} align-top`}>
                        <AdminBadge tone={statusTone(job.status)}>{job.status}</AdminBadge>
                      </td>
                      <td className={`${adminTdClass} align-top text-xs text-[var(--admin-text-muted)]`}>
                        {job.attempts} / {job.maxAttempts}
                      </td>
                      <td className={`${adminTdClass} align-top text-xs text-[var(--admin-text-muted)] whitespace-nowrap`}>
                        {new Date(job.sentAt || job.createdAt).toLocaleString()}
                      </td>
                      <td className={`${adminTdClass} align-top text-right`}>
                        {NON_RESENDABLE.has(job.type) ? (
                          <span
                            title="Single-use secret links cannot be replayed"
                            className="inline-flex items-center gap-1 text-[11px] text-[var(--admin-text-muted)]"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Protected
                          </span>
                        ) : (
                          <AdminButton
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleResend(job.id)}
                            isLoading={resendingId === job.id}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Resend
                          </AdminButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </AdminCard>
    </div>
  );
}
