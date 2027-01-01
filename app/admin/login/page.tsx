"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ExternalLink, RotateCcw } from "lucide-react";
import {
  AuthCard,
  AuthField,
  AuthSubmitButton,
  PasswordField,
} from "@/components/auth/AuthPrimitives";

export default function AdminLoginPage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) {
          window.location.replace("/admin/dashboard");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [mode, setMode] = useState<"CREDENTIALS" | "2FA_CHALLENGE">("CREDENTIALS");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get("reset") === "success") {
        setSuccessMsg("Your admin password has been reset cleanly. Please sign in.");
      }
    } catch {}
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const formEmail = ((formData.get("email") as string) || email).trim();
    const formPassword = (formData.get("password") as string) || password;

    if (!formEmail || !formPassword) {
      setError("Invalid credentials or insufficient access");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const resp = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          email: formEmail,
          password: formPassword,
          twoFactorCode: useRecoveryCode ? undefined : twoFactorCode || undefined,
          recoveryCode: useRecoveryCode ? recoveryCode || undefined : undefined,
        }),
      });
      const res = await resp.json().catch(() => ({}));
      setLoading(false);

      if (resp.ok && res.success) {
        router.refresh();
        window.location.assign("/admin/dashboard");
      } else if (res.requires2FA) {
        setMode("2FA_CHALLENGE");
        setError("");
      } else {
        setError(res.message || "Invalid credentials or insufficient access");
      }
    } catch {
      setLoading(false);
      setError("Network error signing in to admin portal.");
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] text-[#F5F5F5] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-amber-400/5 rounded-full blur-[130px] pointer-events-none" />

      <AuthCard
        badgeLabel="ADMIN SECURE ACCESS"
        title={
          <>
            DISTRICT<span className="text-amber-400">19</span> CONTROL
          </>
        }
        subtitle={
          mode === "2FA_CHALLENGE"
            ? "Two-factor verification required to access operations."
            : "Authorized store personnel only. Sessions are strictly verified and audited."
        }
        error={error}
        success={successMsg}
        footerSlot={
          <div className="flex items-center justify-between text-xs font-mono text-[#A3A3A3]">
            <Link
              href="/"
              className="hover:text-[#F5F5F5] transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>View Public Storefront</span>
            </Link>
            <span className="text-[11px] uppercase tracking-wider">RBAC Protected</span>
          </div>
        }
      >
        {mode === "CREDENTIALS" ? (
          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <AuthField
              id="admin-email"
              label="Work Email Address"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
            />

            <PasswordField
              id="admin-password"
              label="Password"
              name="password"
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              rightSlot={
                <Link
                  href="/admin/forgot-password"
                  className="text-xs text-[#A3A3A3] hover:text-amber-400 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                >
                  Forgot password?
                </Link>
              }
              required
            />

            <AuthSubmitButton id="admin-submit-btn" isLoading={loading}>
              <span>Continue to Dashboard</span>
              <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
            </AuthSubmitButton>
          </form>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 rounded-[4px] bg-amber-400/10 border border-amber-400/30 text-amber-200 text-xs">
              Enter the 6-digit code from your authenticator app or a recovery key.
            </div>

            {!useRecoveryCode ? (
              <AuthField
                label="6-Digit Authenticator Code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value.replace(/[^0-9]/g, ""))}
                autoFocus
                required
              />
            ) : (
              <AuthField
                label="Backup Recovery Code"
                type="text"
                placeholder="A1B2-C3D4"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                autoFocus
                required
              />
            )}

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setUseRecoveryCode((v) => !v)}
                className="text-amber-400 hover:underline"
              >
                {useRecoveryCode ? "Use authenticator app" : "Use backup recovery code"}
              </button>
              <button
                type="button"
                onClick={() => setMode("CREDENTIALS")}
                className="text-[#A3A3A3] hover:text-white inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" /> Back
              </button>
            </div>

            <AuthSubmitButton isLoading={loading}>
              <span>Verify 2FA &amp; Continue</span>
              <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
            </AuthSubmitButton>
          </form>
        )}
      </AuthCard>
    </div>
  );
}
