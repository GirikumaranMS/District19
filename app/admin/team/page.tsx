"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  UserPlus,
  Search,
  RefreshCw,
  Shield,
  Ban,
  CheckCircle2,
  Trash2,
  KeyRound,
  Eye,
  Edit3,
  Copy,
  Mail,
  X,
} from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminStatCard,
  AdminButton,
  AdminBadge,
  AdminField,
  adminInputClass,
  adminSelectClass,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";
import { formatDate } from "@/lib/utils";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "ADMIN" | "MANAGER";
  status: "ACTIVE" | "INVITED" | "DISABLED" | "DELETED";
  isActive: boolean;
  twoFactorEnabled: boolean;
  invitedAt: string | null;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  _count?: { auditLogs: number; stockMovements: number };
}

function statusTone(status: string): "success" | "warning" | "danger" | "neutral" {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "INVITED":
      return "warning";
    case "DISABLED":
    case "DELETED":
      return "danger";
    default:
      return "neutral";
  }
}

export default function AdminTeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [currentAdminId, setCurrentAdminId] = useState<string>("");
  const [counts, setCounts] = useState({
    activeAdminCount: 0,
    active: 0,
    invited: 0,
    disabled: 0,
    deleted: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  // Invite modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: "",
    email: "",
    role: "MANAGER" as "ADMIN" | "MANAGER",
    phone: "",
  });
  const [inviting, setInviting] = useState(false);

  // Edit modal
  const [editMember, setEditMember] = useState<TeamMember | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    role: "MANAGER" as "ADMIN" | "MANAGER",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset password modal
  const [resetMember, setResetMember] = useState<TeamMember | null>(null);
  const [resetMode, setResetMode] = useState<"link" | "direct">("link");
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [savingReset, setSavingReset] = useState(false);

  // View details modal
  const [viewMember, setViewMember] = useState<TeamMember | null>(null);
  const [viewLogs, setViewLogs] = useState<any[]>([]);
  const [loadingView, setLoadingView] = useState(false);

  // Delete confirmation modal
  const [deleteMember, setDeleteMember] = useState<TeamMember | null>(null);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState("");
  const [deleting, setDeleting] = useState(false);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (roleFilter !== "ALL") qs.set("role", roleFilter);
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (statusFilter === "ALL") qs.set("includeDeleted", "true");

      const res = await fetch(`/api/admin/team?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackMsg({ type: "err", text: data.message || "Failed to load team." });
        return;
      }
      setMembers(data.members || []);
      setCurrentAdminId(data.currentAdminId || "");
      if (data.counts) setCounts(data.counts);
    } catch {
      setFeedbackMsg({ type: "err", text: "Network error loading team members." });
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadTeam();
    }, 200);
    return () => clearTimeout(t);
  }, [loadTeam]);

  const isSelf = (m: TeamMember) => m.id === currentAdminId;
  const isLastActiveAdmin = (m: TeamMember) =>
    m.role === "ADMIN" && m.status === "ACTIVE" && m.isActive && counts.activeAdminCount <= 1;

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setFeedbackMsg(null);
    setGeneratedLink(null);
    try {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
        },
        body: JSON.stringify(inviteForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackMsg({ type: "err", text: data.message || "Invite failed." });
        return;
      }
      setFeedbackMsg({ type: "ok", text: data.message || "Team member invited." });
      if (data.inviteUrl) setGeneratedLink(data.inviteUrl);
      setShowInviteModal(false);
      setInviteForm({ name: "", email: "", role: "MANAGER", phone: "" });
      await loadTeam();
    } catch {
      setFeedbackMsg({ type: "err", text: "Network error creating invitation." });
    } finally {
      setInviting(false);
    }
  };

  const handleAction = async (
    member: TeamMember,
    payload: Record<string, unknown>,
    successFallback: string
  ) => {
    setFeedbackMsg(null);
    setGeneratedLink(null);
    try {
      const res = await fetch(`/api/admin/team/${member.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackMsg({ type: "err", text: data.message || "Action failed." });
        return false;
      }
      if (data.inviteUrl) setGeneratedLink(data.inviteUrl);
      setFeedbackMsg({ type: "ok", text: data.message || successFallback });
      await loadTeam();
      return true;
    } catch {
      setFeedbackMsg({ type: "err", text: "Network error updating team member." });
      return false;
    }
  };

  const openViewModal = async (member: TeamMember) => {
    setViewMember(member);
    setViewLogs([]);
    setLoadingView(true);
    try {
      const res = await fetch(`/api/admin/team/${member.id}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setViewLogs(data.recentLogs || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingView(false);
    }
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteMember) return;
    setDeleting(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/admin/team/${deleteMember.id}`, {
        method: "DELETE",
        headers: { "x-district19-client": "admin" },
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackMsg({ type: "err", text: data.message || "Delete failed." });
      } else {
        setFeedbackMsg({ type: "ok", text: data.message || "Member deleted cleanly." });
        setDeleteMember(null);
        setDeleteConfirmEmail("");
        await loadTeam();
      }
    } catch {
      setFeedbackMsg({ type: "err", text: "Network error deleting member." });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Team"
        subtitle="Manage Admin and Manager accounts, send expiring email invites, and review access history."
        actions={
          <>
            <AdminButton type="button" variant="secondary" size="sm" onClick={() => void loadTeam()}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </AdminButton>
            <AdminButton type="button" variant="primary" onClick={() => setShowInviteModal(true)}>
              <UserPlus className="w-4 h-4" />
              Invite team member
            </AdminButton>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label="Active Admins"
          value={counts.activeAdminCount}
          hint="Full system & team control"
        />
        <AdminStatCard label="Active Team" value={counts.active} hint="Admin + Manager access" />
        <AdminStatCard label="Pending Invites" value={counts.invited} hint="48h expiring links" />
        <AdminStatCard
          label="Disabled / Archived"
          value={counts.disabled + counts.deleted}
          hint={`${counts.disabled} disabled · ${counts.deleted} deleted`}
        />
      </div>

      {feedbackMsg && (
        <div
          className={`p-4 rounded-[12px] border text-sm ${
            feedbackMsg.type === "ok"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              : "bg-red-500/10 border-red-500/30 text-red-400"
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {generatedLink && (
        <AdminCard title="Expiring Access Link (Valid 48 hours)">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <input
              type="text"
              readOnly
              value={generatedLink}
              className={`${adminInputClass} font-mono text-xs flex-1`}
            />
            <AdminButton
              type="button"
              variant="secondary"
              onClick={() => {
                navigator.clipboard.writeText(generatedLink);
                setFeedbackMsg({ type: "ok", text: "Invite link copied to clipboard." });
              }}
            >
              <Copy className="w-4 h-4" />
              Copy link
            </AdminButton>
          </div>
        </AdminCard>
      )}

      <AdminCard
        title="Team directory"
        noPadding
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="h-10 pl-9 pr-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="h-10 px-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
            >
              <option value="ALL">All roles</option>
              <option value="ADMIN">Admin</option>
              <option value="MANAGER">Manager</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="h-10 px-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
            >
              <option value="ALL">All (incl. archived)</option>
              <option value="ACTIVE">Active</option>
              <option value="INVITED">Invited</option>
              <option value="DISABLED">Disabled</option>
              <option value="DELETED">Deleted (history kept)</option>
            </select>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={adminThClass}>Member</th>
                <th className={adminThClass}>Role</th>
                <th className={adminThClass}>Status</th>
                <th className={adminThClass}>2FA</th>
                <th className={adminThClass}>Last login</th>
                <th className={`${adminThClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--admin-text-muted)]">
                    Loading team members...
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--admin-text-muted)]">
                    No matching team accounts found.
                  </td>
                </tr>
              ) : (
                members.map((m) => {
                  const selfRow = isSelf(m);
                  const lastAdminRow = isLastActiveAdmin(m);
                  const archived = Boolean(m.deletedAt);

                  return (
                    <tr key={m.id} className="hover:bg-[var(--admin-surface-2)] transition-colors">
                      <td className={adminTdClass}>
                        <div className="font-semibold text-[var(--admin-text)] flex items-center gap-2">
                          <span>{m.name}</span>
                          {selfRow && <AdminBadge tone="info">You</AdminBadge>}
                        </div>
                        <div className="text-xs text-[var(--admin-text-muted)]">{m.email}</div>
                      </td>
                      <td className={adminTdClass}>
                        <AdminBadge tone={m.role === "ADMIN" ? "info" : "neutral"}>
                          {m.role === "ADMIN" ? "Admin" : "Manager"}
                        </AdminBadge>
                      </td>
                      <td className={adminTdClass}>
                        <AdminBadge tone={statusTone(m.status)}>{m.status}</AdminBadge>
                      </td>
                      <td className={adminTdClass}>
                        {m.twoFactorEnabled ? (
                          <AdminBadge tone="success">Enabled</AdminBadge>
                        ) : (
                          <span className="text-xs text-[var(--admin-text-subtle)]">Off</span>
                        )}
                      </td>
                      <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)]`}>
                        {m.lastLoginAt ? formatDate(m.lastLoginAt) : "Never"}
                      </td>
                      <td className={`${adminTdClass} text-right`}>
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openViewModal(m)}
                            title="View details & history"
                            className="p-2 rounded-[8px] border border-[var(--admin-border)] hover:bg-[var(--admin-surface)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {!archived && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditMember(m);
                                  setEditForm({
                                    name: m.name,
                                    phone: m.phone || "",
                                    role: m.role,
                                  });
                                }}
                                title="Edit profile or role"
                                className="p-2 rounded-[8px] border border-[var(--admin-border)] hover:bg-[var(--admin-surface)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {m.status === "INVITED" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleAction(
                                      m,
                                      { action: "resend_invite" },
                                      "Invite link regenerated."
                                    )
                                  }
                                  title="Resend expiring invite link"
                                  className="p-2 rounded-[8px] border border-[var(--admin-border)] hover:bg-[var(--admin-surface)] text-amber-400"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setResetMember(m);
                                  setResetMode("link");
                                  setResetPasswordVal("");
                                }}
                                title="Reset password"
                                className="p-2 rounded-[8px] border border-[var(--admin-border)] hover:bg-[var(--admin-surface)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>

                              {m.status === "DISABLED" ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleAction(
                                      m,
                                      { action: "reactivate" },
                                      `${m.email} reactivated.`
                                    )
                                  }
                                  title="Reactivate account"
                                  className="p-2 rounded-[8px] border border-emerald-500/40 hover:bg-emerald-500/10 text-emerald-400"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={selfRow || lastAdminRow}
                                  onClick={() =>
                                    void handleAction(
                                      m,
                                      { action: "disable" },
                                      `${m.email} disabled and signed out immediately.`
                                    )
                                  }
                                  title={
                                    selfRow
                                      ? "Cannot disable yourself"
                                      : lastAdminRow
                                        ? "Cannot disable the last active Admin"
                                        : "Disable account immediately"
                                  }
                                  className="p-2 rounded-[8px] border border-[var(--admin-border)] hover:bg-amber-500/10 text-amber-400 disabled:opacity-30 disabled:cursor-not-allowed"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={selfRow || lastAdminRow}
                                onClick={() => {
                                  setDeleteMember(m);
                                  setDeleteConfirmEmail("");
                                }}
                                title={
                                  selfRow
                                    ? "Cannot delete yourself"
                                    : lastAdminRow
                                      ? "Cannot delete the last active Admin"
                                      : "Delete member (keeps historical records)"
                                }
                                className="p-2 rounded-[8px] border border-[var(--admin-border)] hover:bg-red-500/10 text-red-400 disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--admin-text)]">Invite team member</h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <AdminField label="Full name">
                <input
                  type="text"
                  required
                  value={inviteForm.name}
                  onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                  placeholder="e.g. Priya Sharma"
                  className={adminInputClass}
                />
              </AdminField>
              <AdminField label="Work email">
                <input
                  type="email"
                  required
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  placeholder="priya@district19.in"
                  className={adminInputClass}
                />
              </AdminField>
              <AdminField label="Phone (optional)">
                <input
                  type="text"
                  value={inviteForm.phone}
                  onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                  placeholder="+91 98..."
                  className={adminInputClass}
                />
              </AdminField>
              <AdminField
                label="Role"
                hint="Manager: Catalog, categories, variants, sizes, prices, inventory, media. Admin: Full access."
              >
                <select
                  value={inviteForm.role}
                  onChange={(e) =>
                    setInviteForm({ ...inviteForm, role: e.target.value as "ADMIN" | "MANAGER" })
                  }
                  className={adminSelectClass}
                >
                  <option value="MANAGER">Manager (Catalog & Inventory)</option>
                  <option value="ADMIN">Admin (Full Access)</option>
                </select>
              </AdminField>
              <div className="flex justify-end gap-2 pt-2">
                <AdminButton
                  type="button"
                  variant="secondary"
                  onClick={() => setShowInviteModal(false)}
                >
                  Cancel
                </AdminButton>
                <AdminButton type="submit" variant="primary" isLoading={inviting}>
                  Send invite
                </AdminButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editMember && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--admin-text)]">Edit team member</h3>
              <button
                type="button"
                onClick={() => setEditMember(null)}
                className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingEdit(true);
                const ok = await handleAction(
                  editMember,
                  {
                    action: "edit",
                    name: editForm.name,
                    phone: editForm.phone || null,
                    role: editForm.role,
                  },
                  `Updated ${editMember.email}.`
                );
                setSavingEdit(false);
                if (ok) setEditMember(null);
              }}
              className="space-y-4"
            >
              <AdminField label="Full name">
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className={adminInputClass}
                />
              </AdminField>
              <AdminField label="Phone">
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className={adminInputClass}
                />
              </AdminField>
              <AdminField
                label="Role"
                hint={
                  isSelf(editMember)
                    ? "You cannot demote your own role."
                    : isLastActiveAdmin(editMember)
                      ? "Cannot demote the last active Admin."
                      : "Changing a role immediately refreshes active sessions."
                }
              >
                <select
                  value={editForm.role}
                  disabled={isSelf(editMember) || isLastActiveAdmin(editMember)}
                  onChange={(e) =>
                    setEditForm({ ...editForm, role: e.target.value as "ADMIN" | "MANAGER" })
                  }
                  className={adminSelectClass}
                >
                  <option value="MANAGER">Manager (Catalog & Inventory)</option>
                  <option value="ADMIN">Admin (Full Access)</option>
                </select>
              </AdminField>
              <div className="flex justify-end gap-2 pt-2">
                <AdminButton type="button" variant="secondary" onClick={() => setEditMember(null)}>
                  Cancel
                </AdminButton>
                <AdminButton type="submit" variant="primary" isLoading={savingEdit}>
                  Save changes
                </AdminButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetMember && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--admin-text)]">
                Reset password — {resetMember.name}
              </h3>
              <button
                type="button"
                onClick={() => setResetMember(null)}
                className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingReset(true);
                const ok = await handleAction(
                  resetMember,
                  resetMode === "direct"
                    ? { action: "reset_password", newPassword: resetPasswordVal }
                    : { action: "reset_password" },
                  "Password reset completed."
                );
                setSavingReset(false);
                if (ok) setResetMember(null);
              }}
              className="space-y-4"
            >
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetMode("link")}
                  className={`flex-1 h-10 rounded-[8px] text-xs font-medium border ${
                    resetMode === "link"
                      ? "bg-[var(--admin-accent-soft)] border-[var(--admin-accent)] text-[var(--admin-accent-text)]"
                      : "border-[var(--admin-border)] text-[var(--admin-text-muted)]"
                  }`}
                >
                  Send expiring reset link
                </button>
                <button
                  type="button"
                  onClick={() => setResetMode("direct")}
                  className={`flex-1 h-10 rounded-[8px] text-xs font-medium border ${
                    resetMode === "direct"
                      ? "bg-[var(--admin-accent-soft)] border-[var(--admin-accent)] text-[var(--admin-accent-text)]"
                      : "border-[var(--admin-border)] text-[var(--admin-text-muted)]"
                  }`}
                >
                  Set temporary password
                </button>
              </div>
              {resetMode === "direct" ? (
                <AdminField label="New temporary password (min 8 chars)">
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    placeholder="Enter temporary password"
                    className={adminInputClass}
                  />
                </AdminField>
              ) : (
                <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                  All active sessions for <strong>{resetMember.email}</strong> will be revoked immediately, and a 48-hour reset link will be emailed and shown for copying.
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <AdminButton type="button" variant="secondary" onClick={() => setResetMember(null)}>
                  Cancel
                </AdminButton>
                <AdminButton type="submit" variant="primary" isLoading={savingReset}>
                  Confirm reset
                </AdminButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteMember && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[12px] bg-[var(--admin-surface)] border border-red-500/40 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-red-400">Delete team member</h3>
              <button
                type="button"
                onClick={() => setDeleteMember(null)}
                className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
              This revokes all sessions immediately and blocks future sign-ins for{" "}
              <strong className="text-[var(--admin-text)]">{deleteMember.email}</strong>. Past audit logs and stock movements remain intact for compliance.
            </p>
            <form onSubmit={handleConfirmDelete} className="space-y-4">
              <AdminField label={`Type ${deleteMember.email} to confirm`}>
                <input
                  type="text"
                  required
                  value={deleteConfirmEmail}
                  onChange={(e) => setDeleteConfirmEmail(e.target.value)}
                  placeholder={deleteMember.email}
                  className={adminInputClass}
                />
              </AdminField>
              <div className="flex justify-end gap-2 pt-2">
                <AdminButton
                  type="button"
                  variant="secondary"
                  onClick={() => setDeleteMember(null)}
                >
                  Cancel
                </AdminButton>
                <AdminButton
                  type="submit"
                  variant="danger"
                  isLoading={deleting}
                  disabled={deleteConfirmEmail.trim().toLowerCase() !== deleteMember.email.toLowerCase()}
                >
                  Delete member
                </AdminButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Member Modal */}
      {viewMember && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--admin-text)] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--admin-accent)]" />
                  <span>{viewMember.name}</span>
                </h3>
                <p className="text-xs text-[var(--admin-text-muted)]">{viewMember.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewMember(null)}
                className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-[8px] bg-[var(--admin-surface-2)]">
                <div className="text-[var(--admin-text-muted)]">Role</div>
                <div className="font-semibold mt-0.5">{viewMember.role}</div>
              </div>
              <div className="p-3 rounded-[8px] bg-[var(--admin-surface-2)]">
                <div className="text-[var(--admin-text-muted)]">Status</div>
                <div className="font-semibold mt-0.5">{viewMember.status}</div>
              </div>
              <div className="p-3 rounded-[8px] bg-[var(--admin-surface-2)]">
                <div className="text-[var(--admin-text-muted)]">Audit actions</div>
                <div className="font-semibold mt-0.5">{viewMember._count?.auditLogs ?? 0}</div>
              </div>
              <div className="p-3 rounded-[8px] bg-[var(--admin-surface-2)]">
                <div className="text-[var(--admin-text-muted)]">Stock changes</div>
                <div className="font-semibold mt-0.5">{viewMember._count?.stockMovements ?? 0}</div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
                Recent audit trail
              </h4>
              {loadingView ? (
                <div className="text-xs text-[var(--admin-text-muted)] py-4">Loading history...</div>
              ) : viewLogs.length === 0 ? (
                <div className="text-xs text-[var(--admin-text-muted)] py-4">
                  No recorded audit activity yet.
                </div>
              ) : (
                <div className="divide-y divide-[var(--admin-border)] border border-[var(--admin-border)] rounded-[8px]">
                  {viewLogs.map((log) => (
                    <div key={log.id} className="p-3 text-xs flex items-center justify-between gap-3">
                      <div>
                        <span className="font-semibold text-[var(--admin-text)]">{log.action}</span>{" "}
                        <span className="text-[var(--admin-text-muted)]">
                          on {log.entity} {log.entityId ? `(${log.entityId.slice(0, 12)})` : ""}
                        </span>
                      </div>
                      <span className="text-[var(--admin-text-subtle)] shrink-0">
                        {formatDate(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
