"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import {
  AuthCard,
  AuthField,
  AuthSubmitButton,
  PasswordField,
} from "@/components/auth/AuthPrimitives";

function ForgotPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState<{ message: string; resetUrl?: string } | null>(null);
  const [requestError, setRequestError] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState("");
  const [resetError, setResetError] = useState("");

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setRequestError("Enter a valid email address.");
      return;
    }

    setIsSubmittingEmail(true);
    setRequestError("");
    setRequestSuccess(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setRequestSuccess({
          message: data.message || "If an account exists with this email, a reset link has been sent.",
          resetUrl: data.resetUrl,
        });
      } else {
        setRequestError(data.message || "Failed to process request. Please check email address.");
      }
    } catch (err: any) {
      setRequestError(err.message || "Network error. Please try again.");
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetSuccess("");

    if (newPassword.length < 8) {
      setResetError("Password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setIsResetting(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          token: tokenFromUrl,
          newPassword,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setResetSuccess(data.message || "Password updated.");
        setTimeout(() => {
          router.push("/login?reset=success");
        }, 1600);
      } else {
        setResetError(data.message || "Failed to reset password. Link may have expired.");
      }
    } catch (err: any) {
      setResetError(err.message || "Network error. Please try again.");
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <AuthCard
      badgeLabel="DISTRICT19 MEMBER ACCESS"
      title={tokenFromUrl ? "NEW PASSWORD" : "RESET PASSWORD"}
      subtitle={
        tokenFromUrl
          ? "Enter and confirm your new password."
          : "Enter your account email address to receive a password reset link."
      }
      error={tokenFromUrl ? resetError : requestError}
      success={tokenFromUrl ? resetSuccess : undefined}
      footerSlot={
        <div className="text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-[#A3A3A3] hover:text-amber-400 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      }
    >
      {tokenFromUrl ? (
        <form onSubmit={handlePasswordResetSubmit} noValidate className="space-y-4">
          <PasswordField
            label="New Password"
            name="newPassword"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />

          <PasswordField
            label="Confirm New Password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={
              newPassword && confirmPassword && newPassword !== confirmPassword
                ? "Passwords do not match."
                : undefined
            }
            required
          />

          <AuthSubmitButton isLoading={isResetting}>
            <span>Save New Password</span>
            <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
          </AuthSubmitButton>
        </form>
      ) : requestSuccess ? (
        <div className="p-4 rounded-[4px] bg-emerald-950/60 border border-emerald-700/80 text-emerald-200 text-xs space-y-3">
          <div className="flex items-center gap-2 font-semibold uppercase">
            <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>Reset Instructions Dispatched</span>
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
            label="Registered Email Address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <AuthSubmitButton isLoading={isSubmittingEmail}>
            <span>Send Reset Link</span>
            <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
          </AuthSubmitButton>
        </form>
      )}
    </AuthCard>
  );
}

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#0A0A0A]">
      <Suspense
        fallback={
          <div className="text-xs font-mono tracking-widest text-[#A3A3A3]">
            LOADING RESET PORTAL...
          </div>
        }
      >
        <ForgotPasswordForm />
      </Suspense>
    </div>
  );
}
