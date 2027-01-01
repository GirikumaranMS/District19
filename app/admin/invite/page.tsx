"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  AuthCard,
  AuthSubmitButton,
  PasswordField,
} from "@/components/auth/AuthPrimitives";

function AdminInviteInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [checking, setChecking] = useState(true);
  const [inviteInfo, setInviteInfo] = useState<{
    name: string;
    email: string;
    role: string;
    expiresAt: string;
  } | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("Invite token is missing.");
      setChecking(false);
      return;
    }

    fetch(`/api/admin/auth/invite?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.message || "Invite link is invalid or has expired.");
          return;
        }
        setInviteInfo(data.invite);
      })
      .catch(() => setError("Failed to verify invitation link."))
      .finally(() => setChecking(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
        },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Failed to activate admin account.");
        setSubmitting(false);
        return;
      }
      router.refresh();
      window.location.assign("/admin/dashboard");
    } catch {
      setError("Network error activating your admin account.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] text-[#F5F5F5] flex flex-col items-center justify-center p-4">
      <AuthCard
        badgeLabel="ADMIN TEAM INVITATION"
        title={
          <>
            DISTRICT<span className="text-amber-400">19</span> TEAM
          </>
        }
        subtitle={
          inviteInfo
            ? `Activate your ${inviteInfo.role} access for ${inviteInfo.email}`
            : "Accept your District19 Admin invitation"
        }
        error={error}
        footerSlot={
          <div className="text-xs font-mono text-[#A3A3A3] flex justify-between">
            <Link href="/admin/login" className="hover:text-white">
              Back to Admin Login
            </Link>
            <span>Single-use Invite</span>
          </div>
        }
      >
        {checking ? (
          <div className="py-6 text-center text-xs font-mono text-[#A3A3A3]">
            VERIFYING INVITATION TOKEN...
          </div>
        ) : !inviteInfo ? (
          <div className="py-4 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-red-400 mx-auto" />
            <p className="text-xs text-[#A3A3A3]">
              Ask a District19 Admin to issue a fresh invite link from Team Management.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 rounded-[6px] bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Invited as <strong>{inviteInfo.role}</strong> ({inviteInfo.name})
              </span>
            </div>

            <PasswordField
              label="Create Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters, mixed case & number"
              required
            />

            <PasswordField
              label="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              required
            />

            <AuthSubmitButton isLoading={submitting}>
              <span>Set Password &amp; Sign In</span>
              <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
            </AuthSubmitButton>
          </form>
        )}
      </AuthCard>
    </div>
  );
}

export default function AdminInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#000000] text-[#A3A3A3] flex items-center justify-center text-xs font-mono">
          LOADING INVITE...
        </div>
      }
    >
      <AdminInviteInner />
    </Suspense>
  );
}
