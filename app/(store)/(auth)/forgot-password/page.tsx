"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Lock, ShieldCheck, ArrowRight, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

function ForgotPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token");

  // Step 1: Request Email State
  const [email, setEmail] = useState("");
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState<{ message: string; resetUrl?: string } | null>(null);
  const [requestError, setRequestError] = useState("");

  // Step 2: Set New Password State
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState("");
  const [resetError, setResetError] = useState("");

  // Handler 1: Submit Email for Reset Link
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsSubmittingEmail(true);
    setRequestError("");
    setRequestSuccess(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setRequestSuccess({
          message: data.message || `Reset instructions sent to ${email}`,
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

  // Handler 2: Submit New Password with Token
  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetSuccess("");

    if (newPassword.length < 6) {
      setResetError("Password must be at least 6 characters long.");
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: tokenFromUrl,
          newPassword,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setResetSuccess(data.message || "Password successfully changed!");
        setTimeout(() => {
          router.push("/login?reset=success");
        }, 2000);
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
    <div className="w-full max-w-md bg-[#0E0E0E] border border-[#222222] p-8 space-y-6 animate-fade-in shadow-2xl">
      <div className="text-center space-y-2">
        <span className="text-[10px] font-mono font-bold tracking-widest text-neutral-400 uppercase">
          District Security Portal
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
          {tokenFromUrl ? "NEW PASSWORD" : "RESET PASSWORD"}
        </h1>
        <p className="text-xs text-neutral-400">
          {tokenFromUrl
            ? "Enter and confirm your new secure password."
            : "Enter your registered email address to receive a secure password reset link."}
        </p>
      </div>

      {/* ============================================================== */}
      {/* FLOW B: USER HAS TOKEN FROM RESET LINK */}
      {/* ============================================================== */}
      {tokenFromUrl ? (
        <div className="space-y-4">
          {resetSuccess ? (
            <div className="p-4 bg-emerald-950/70 border border-emerald-800 text-emerald-400 text-xs font-mono space-y-3">
              <div className="flex items-center gap-2 font-bold uppercase">
                <Check className="w-4 h-4" /> Password Updated
              </div>
              <p className="text-neutral-300 font-sans">
                {resetSuccess} Redirecting to login...
              </p>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs text-emerald-300 underline font-bold uppercase"
              >
                Sign In Now <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
              {resetError && (
                <div className="p-3 bg-red-950/70 border border-red-800 text-red-400 text-xs font-mono">
                  ⚠️ {resetError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  New Password (min 6 characters)
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-neutral-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Input
                label="Confirm New Password"
                type="password"
                placeholder="••••••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                helperText={
                  newPassword && confirmPassword && newPassword !== confirmPassword
                    ? "Passwords do not match."
                    : undefined
                }
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isResetting}
                className="w-full text-xs tracking-widest mt-2"
              >
                SAVE NEW PASSWORD
              </Button>
            </form>
          )}
        </div>
      ) : (
        /* ============================================================== */
        /* FLOW A: USER ENTERS EMAIL FOR RESET LINK */
        /* ============================================================== */
        <div className="space-y-4">
          {requestSuccess ? (
            <div className="p-4 bg-emerald-950/70 border border-emerald-800 text-emerald-300 text-xs font-mono space-y-3">
              <div className="flex items-center gap-2 font-bold uppercase">
                <Check className="w-4 h-4 text-emerald-400" /> Reset Instructions Dispatched
              </div>
              <p className="text-neutral-300 font-sans">
                {requestSuccess.message}
              </p>
              {requestSuccess.resetUrl && (
                <div className="pt-2 border-t border-emerald-900/60">
                  <span className="text-[10px] uppercase text-emerald-400 block font-bold mb-1">
                    Direct Reset Link (Instant Access):
                  </span>
                  <a
                    href={requestSuccess.resetUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-900/40 hover:bg-emerald-800/60 text-emerald-200 border border-emerald-700 text-xs font-mono font-bold uppercase transition-colors"
                  >
                    <span>Click here to set new password</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {requestError && (
                <div className="p-3 bg-red-950/70 border border-red-800 text-red-400 text-xs font-mono">
                  ⚠️ {requestError}
                </div>
              )}

              <Input
                label="Registered Account Email"
                type="email"
                placeholder="girims2001@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmittingEmail}
                className="w-full text-xs tracking-widest mt-2"
              >
                SEND RESET LINK
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Bottom Navigation */}
      <div className="text-center pt-4 border-t border-[#222]">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Member Login</span>
        </Link>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="text-xs font-mono tracking-widest text-neutral-400">
            LOADING SECURITY RESET...
          </div>
        }
      >
        <ForgotPasswordForm />
      </Suspense>
    </div>
  );
}
