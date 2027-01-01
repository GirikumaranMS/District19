"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, EyeOff, MessageSquare, RefreshCw, Star, Trash2 } from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  AdminBadge,
} from "@/components/admin/AdminUI";
import { decodeFeedbackForDisplay } from "@/lib/feedback/validation";

interface AdminFeedbackRow {
  id: string;
  name: string;
  rating: number;
  comment: string | null;
  status: "PENDING" | "APPROVED" | "HIDDEN";
  createdAt: string;
  user?: { id: string; email: string } | null;
}

type FilterTab = "ALL" | "PENDING" | "APPROVED" | "HIDDEN";

export default function AdminFeedbackPage() {
  const [feedbacks, setFeedbacks] = useState<AdminFeedbackRow[]>([]);
  const [counts, setCounts] = useState({ ALL: 0, PENDING: 0, APPROVED: 0, HIDDEN: 0 });
  const [approvedSummary, setApprovedSummary] = useState({ averageRating: 0, totalRatings: 0 });
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [noticeMsg, setNoticeMsg] = useState("");

  const fetchFeedbacks = useCallback(async (tab: FilterTab) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/admin/feedback?status=${tab}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Could not load feedback.");
        return;
      }
      setFeedbacks(Array.isArray(data.feedbacks) ? data.feedbacks : []);
      if (data.counts) setCounts(data.counts);
      if (data.approvedSummary) setApprovedSummary(data.approvedSummary);
    } catch {
      setErrorMsg("Network error loading customer feedback.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchFeedbacks(activeTab);
  }, [activeTab, fetchFeedbacks]);

  const handleStatusChange = async (id: string, status: "APPROVED" | "HIDDEN") => {
    setBusyId(id);
    setErrorMsg("");
    setNoticeMsg("");
    try {
      const res = await fetch("/api/admin/feedback", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.message || "Could not update feedback status.");
        return;
      }
      setNoticeMsg(`Feedback updated to ${status.toLowerCase()}.`);
      await fetchFeedbacks(activeTab);
    } catch {
      setErrorMsg("Network error updating feedback.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Permanently delete this feedback entry?")) return;
    setBusyId(id);
    setErrorMsg("");
    setNoticeMsg("");
    try {
      const res = await fetch(`/api/admin/feedback?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "x-district19-client": "web" },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.message || "Could not delete feedback.");
        return;
      }
      setNoticeMsg("Feedback deleted.");
      await fetchFeedbacks(activeTab);
    } catch {
      setErrorMsg("Network error deleting feedback.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`Feedback (${counts.ALL})`}
        subtitle="Moderate customer reviews for spam or abuse while preserving genuine ratings."
        actions={
          <>
            <AdminBadge tone="info">
              Approved avg:{" "}
              {approvedSummary.totalRatings > 0
                ? `${approvedSummary.averageRating.toFixed(1)}★ (${approvedSummary.totalRatings})`
                : "No reviews yet"}
            </AdminBadge>
            <AdminButton
              type="button"
              variant="secondary"
              size="sm"
              isLoading={loading}
              onClick={() => void fetchFeedbacks(activeTab)}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </AdminButton>
          </>
        }
      />

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-sm">
          {noticeMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {(["ALL", "PENDING", "APPROVED", "HIDDEN"] as FilterTab[]).map((tab) => {
          const active = activeTab === tab;
          const label = tab.charAt(0) + tab.slice(1).toLowerCase();
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                active
                  ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] border-[var(--admin-accent)]/30"
                  : "bg-[var(--admin-surface)] text-[var(--admin-text-muted)] border-[var(--admin-border)] hover:text-[var(--admin-text)]"
              }`}
            >
              {label} ({counts[tab]})
            </button>
          );
        })}
      </div>

      {loading ? (
        <AdminCard>
          <div className="py-10 text-center text-sm text-[var(--admin-text-muted)]">
            Loading customer feedback...
          </div>
        </AdminCard>
      ) : feedbacks.length === 0 ? (
        <AdminCard>
          <div className="py-10 text-center space-y-2">
            <MessageSquare className="w-6 h-6 mx-auto text-[var(--admin-text-subtle)]" />
            <p className="text-sm font-medium text-[var(--admin-text)]">
              No feedback entries in this view
            </p>
          </div>
        </AdminCard>
      ) : (
        <div className="space-y-3">
          {feedbacks.map((item) => {
            const busy = busyId === item.id;
            const tone =
              item.status === "APPROVED"
                ? "success"
                : item.status === "HIDDEN"
                  ? "danger"
                  : "warning";

            return (
              <AdminCard key={item.id}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-semibold text-sm text-[var(--admin-text)]">
                        {decodeFeedbackForDisplay(item.name)}
                      </span>
                      <span className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= item.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-[var(--admin-border-strong)]"
                            }`}
                          />
                        ))}
                      </span>
                      <AdminBadge tone={tone}>
                        {item.status.charAt(0) + item.status.slice(1).toLowerCase()}
                      </AdminBadge>
                      <span className="text-xs text-[var(--admin-text-subtle)]">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>

                    {item.comment ? (
                      <p className="text-sm text-[var(--admin-text-muted)] leading-relaxed break-words">
                        &ldquo;{decodeFeedbackForDisplay(item.comment)}&rdquo;
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--admin-text-subtle)] italic">
                        No comment provided.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.status !== "APPROVED" && (
                      <AdminButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => handleStatusChange(item.id, "APPROVED")}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Approve
                      </AdminButton>
                    )}
                    {item.status !== "HIDDEN" && (
                      <AdminButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => handleStatusChange(item.id, "HIDDEN")}
                      >
                        <EyeOff className="w-3.5 h-3.5" /> Hide
                      </AdminButton>
                    )}
                    <AdminButton
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </AdminButton>
                  </div>
                </div>
              </AdminCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
