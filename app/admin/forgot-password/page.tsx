"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, AlertTriangle } from "lucide-react";
import {
  AuthCard,
  AuthField,
  AuthSubmitButton,
  PasswordField,
} from "@/components/auth/AuthPrimitives";

function AdminForgotPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState<{
    message: string;
    resetUrl?: string;
  } | null>(null);
  const [requestError, setRequestError] = useState("");

  const [verifyingToken, setVerifyingToken] = useState(Boolean(tokenFromUrl));
  const [tokenInfo, setTokenInfo] = useState<{
    name: string;
    email: string;
    role: string;
  } | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState("");
  const [resetError, setResetError] = useState("");

  useEffect(() => {
    if (!tokenFromUrl) {
      setVerifyingToken(false);
      return;
    }
    setVerifyingToken(true);
    setResetError("");
    fetch(`/api/admin/auth/reset-password?token=${encodeURIComponent(tokenFromUrl)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.valid) {
          setResetError(data.message || "This password reset link is invalid or has expired.");
          setTokenInfo(null);
          return;
        }
        setTokenInfo(data.user || null);
      })
      .catch(() => {
        setResetError("Unable to verify reset link.");
        setTokenInfo(null);
      })
      .finally(() => setVerifyingToken(false));
  }, [tokenFromUrl]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setRequestError("Enter a valid work email address.");
      return;
    }

    setIsSubmittingEmail(true);
    setRequestError("");
    setRequestSuccess(null);

    try {
      const res = await fetch("/api/admin/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
        },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setRequestSuccess({
          message:
            data.message ||
            "If an active Admin or Manager account exists with this email, a password reset link has been sent.",
          resetUrl: data.resetUrl,
        });
      } else {
        setRequestError(data.message || "Failed to send reset link.");
      }
    } catch {
      setRequestError("Network error. Please try again.");
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetSuccess("");

    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setResetError("Password must be at least 8 characters and include letters and a number.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setIsResetting(true);
    try {
      const res = await fetch("/api/admin/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          token: tokenFromUrl,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setResetSuccess(data.message || "Password updated.");
        setTimeout(() => {
          router.push("/admin/login?reset=success");
        }, 1500);
      } else {
        setResetError(data.message || "Failed to reset password. Link may have expired.");
      }
    } catch {
      setResetError("Network error. Please try again.");
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] text-[#F5F5F5] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-amber-400/5 rounded-full blur-[130px] pointer-events-none" />

      <AuthCard
        badgeLabel="ADMIN & MANAGER RECOVERY"
        title={tokenFromUrl ? "SET NEW PASSWORD" : "ADMIN PASSWORD RESET"}
        subtitle={
          tokenFromUrl
            ? tokenInfo
              ? `Resetting password for ${tokenInfo.email} (${tokenInfo.role}).`
              : "Set a new password for your Admin or Manager account."
            : "Enter your Admin or Manager email address to receive a single-use reset link."
        }
        error={tokenFromUrl ? resetError : requestError}
        success={tokenFromUrl ? resetSuccess : undefined}
        footerSlot={
          <div className="text-center">
            <Link
              href="/admin/login"
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-[#A3A3A3] hover:text-amber-400 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Admin Login</span>
            </Link>
          </div>
        }
      >
        {tokenFromUrl ? (
          verifyingToken ? (
            <div className="py-6 text-center text-xs font-mono text-[#A3A3A3]">
              VERIFYING ADMIN RESET LINK...
            </div>
          ) : !tokenInfo && !resetSuccess ? (
            <div className="py-4 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-red-400 mx-auto" />
              <p className="text-xs text-[#A3A3A3]">
                This reset link has expired, was already used, or is invalid. Request a new link below.
              </p>
              <Link
                href="/admin/forgot-password"
                className="inline-flex items-center justify-center h-10 px-4 rounded-[6px] bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] text-xs font-bold uppercase tracking-wider"
              >
                Request New Link
              </Link>
            </div>
          ) : (
            <form onSubmit={handlePasswordResetSubmit} noValidate className="space-y-4">
              <PasswordField
                label="New Password"
                name="newPassword"
                autoComplete="new-password"
                placeholder="Min 8 chars with letters & numbers"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isResetting}
                required
              />

              <PasswordField
                label="Confirm New Password"
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={
                  newPassword && confirmPassword && newPassword !== confirmPassword
                    ? "Passwords do not match."
                    : undefined
                }
                disabled={isResetting}
                required
              />

              <AuthSubmitButton isLoading={isResetting}>
                <span>Update Password</span>
                <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
              </AuthSubmitButton>
            </form>
          )
        ) : requestSuccess ? (
          <div className="p-4 rounded-[4px] bg-emerald-950/60 border border-emerald-700/80 text-emerald-200 text-xs space-y-3">
            <div className="flex items-center gap-2 font-semibold uppercase">
              <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Reset Link Dispatched</span>
            </div>
            <p className="text-[#D4D4D4]">{requestSuccess.message}</p>
            {requestSuccess.resetUrl && (
              <div className="pt-2 border-t border-emerald-800/60">
                <a
                  href={requestSuccess.resetUrl}
                  className="inline-flex items-center gap-1.5 text-amber-300 hover:underline font-mono font-semibold"
                >
                  <span>Open local dev reset link</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
            <AuthField
              label="Admin or Manager Email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="admin@district19official.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmittingEmail}
              required
            />

            <AuthSubmitButton isLoading={isSubmittingEmail}>
              <span>Send Reset Link</span>
              <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
            </AuthSubmitButton>
          </form>
        )}
      </AuthCard>
    </div>
  );
}

export default function AdminForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#000000] text-[#A3A3A3] flex items-center justify-center text-xs font-mono">
          LOADING ADMIN RESET PORTAL...
        </div>
      }
    >
      <AdminForgotPasswordInner />
    </Suspense>
  );
}
