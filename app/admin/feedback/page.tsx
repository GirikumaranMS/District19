"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  EyeOff,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAdminTheme } from "@/lib/store/admin-theme-context";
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
  const { isLight } = useAdminTheme();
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

  const handleStatusChange = async (id: string, status: "APPROVED" | "HIDDEN" | "PENDING") => {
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
      setNoticeMsg(`Feedback marked as ${status}.`);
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

  const surfaceCls = isLight
    ? "bg-white border-slate-200 text-slate-900"
    : "bg-[#0E0E0E] border-[#222] text-white";

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222] pb-6">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Moderation &amp; Quality Signals
          </span>
          <h1
            className={`text-2xl sm:text-3xl font-black uppercase tracking-tight mt-1 ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            CUSTOMER FEEDBACK ({counts.ALL})
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className={`px-3.5 py-2 border text-xs font-mono ${surfaceCls}`}>
            APPROVED AVG:{" "}
            <strong className="text-amber-400">
              {approvedSummary.totalRatings > 0
                ? `${approvedSummary.averageRating.toFixed(1)}★`
                : "No reviews yet"}
            </strong>{" "}
            ({approvedSummary.totalRatings})
          </div>
          <Button
            variant="outline"
            size="md"
            onClick={() => void fetchFeedbacks(activeTab)}
            isLoading={loading}
            className="flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>REFRESH</span>
          </Button>
        </div>
      </div>

      {/* Policy Guardrail Notice */}
      <div className="p-4 border border-amber-500/30 bg-amber-500/10 text-amber-200 text-xs font-mono flex items-start gap-3">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>
          MODERATION POLICY: Use Approve / Hide / Delete only to remove spam, links, or abusive content — never hide honest low ratings from genuine customers.
        </span>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-950/60 border border-red-800 text-red-300 text-xs font-mono">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="p-3 bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs font-mono">
          {noticeMsg}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["ALL", "PENDING", "APPROVED", "HIDDEN"] as FilterTab[]).map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-2 text-xs font-mono font-bold uppercase border transition-colors ${
                active
                  ? "bg-amber-400 text-black border-amber-400"
                  : isLight
                    ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                    : "bg-[#111] border-[#262626] text-neutral-300 hover:text-white"
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          );
        })}
      </div>

      {/* Feedback List */}
      {loading ? (
        <div className={`p-10 border text-center text-xs font-mono text-neutral-400 ${surfaceCls}`}>
          LOADING CUSTOMER FEEDBACK...
        </div>
      ) : feedbacks.length === 0 ? (
        <div className={`p-10 border text-center space-y-2 ${surfaceCls}`}>
          <MessageSquare className="w-6 h-6 mx-auto text-neutral-500" />
          <p className="text-sm font-bold uppercase">No feedback entries in this view</p>
        </div>
      ) : (
        <div className="space-y-3">
          {feedbacks.map((item) => {
            const busy = busyId === item.id;
            const statusColor =
              item.status === "APPROVED"
                ? "bg-emerald-950 text-emerald-300 border-emerald-700"
                : item.status === "HIDDEN"
                  ? "bg-red-950 text-red-300 border-red-800"
                  : "bg-amber-950 text-amber-300 border-amber-700";

            return (
              <div
                key={item.id}
                className={`p-5 border flex flex-col md:flex-row md:items-center justify-between gap-4 ${surfaceCls}`}
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-bold text-sm">
                      {decodeFeedbackForDisplay(item.name)}
                    </span>
                    <span className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= item.rating
                              ? "fill-amber-400 text-amber-400"
                              : "fill-neutral-700 text-neutral-700"
                          }`}
                        />
                      ))}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border ${statusColor}`}
                    >
                      {item.status}
                    </span>
                    <span className="text-[11px] font-mono text-neutral-400">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                    {item.user?.email && (
                      <span className="text-[11px] font-mono text-neutral-500">
                        ({item.user.email})
                      </span>
                    )}
                  </div>

                  {item.comment ? (
                    <p
                      className={`text-sm leading-relaxed break-words ${
                        isLight ? "text-slate-700" : "text-neutral-300"
                      }`}
                    >
                      &ldquo;{decodeFeedbackForDisplay(item.comment)}&rdquo;
                    </p>
                  ) : (
                    <p className="text-xs font-mono text-neutral-500 italic">No comment provided.</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {item.status !== "APPROVED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(item.id, "APPROVED")}
                      className="px-3 py-1.5 text-xs font-mono font-bold uppercase bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-700 flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                  )}
                  {item.status !== "HIDDEN" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(item.id, "HIDDEN")}
                      className="px-3 py-1.5 text-xs font-mono font-bold uppercase bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-600 flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(item.id)}
                    className="px-3 py-1.5 text-xs font-mono font-bold uppercase bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
