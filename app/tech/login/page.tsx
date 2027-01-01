"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Copy, ExternalLink, RotateCcw, ShieldCheck } from "lucide-react";
import {
  AuthCard,
  AuthField,
  AuthSubmitButton,
  PasswordField,
} from "@/components/auth/AuthPrimitives";

type StepMode = "CREDENTIALS" | "2FA_CHALLENGE" | "2FA_ENROLL" | "RECOVERY_CODES_SAVED";

function TechLoginContent() {
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");

  const [mode, setMode] = useState<StepMode>("CREDENTIALS");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  const [qrCodeDataUrl, setQrCodeDataUrl] = useState("");
  const [manualSecret, setManualSecret] = useState("");
  const [enrollCode, setEnrollCode] = useState("");
  const [generatedRecoveryCodes, setGeneratedRecoveryCodes] = useState<string[]>([]);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    reason === "idle_timeout"
      ? "Session timed out after 30 minutes of inactivity. Please authenticate again."
      : ""
  );

  useEffect(() => {
    fetch("/api/tech/auth/me", { cache: "no-store" })
      .then((res) => {
        if (res.ok) window.location.replace("/tech/overview");
      })
      .catch(() => {});
  }, []);

  const handleCredentialsOrChallenge = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/tech/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(mode === "2FA_CHALLENGE" && !useRecoveryCode ? { twoFactorCode } : {}),
          ...(mode === "2FA_CHALLENGE" && useRecoveryCode ? { recoveryCode } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data?.success) {
        window.location.assign("/tech/overview");
        return;
      }
      if (data?.requires2FASetup) {
        setQrCodeDataUrl(data.qrCodeDataUrl || "");
        setManualSecret(data.manualSecret || "");
        setMode("2FA_ENROLL");
        return;
      }
      if (data?.requires2FA) {
        setMode("2FA_CHALLENGE");
        return;
      }

      setError(data?.message || "Invalid credentials or insufficient access");
    } catch {
      setError("Unable to reach authentication service.");
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll2FA = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/tech/auth/enroll-2fa", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
        },
        body: JSON.stringify({ code: enrollCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        setGeneratedRecoveryCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : []);
        setMode("RECOVERY_CODES_SAVED");
        return;
      }
      setError(data?.message || "Invalid authenticator code.");
    } catch {
      setError("2FA enrollment failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] text-[#F5F5F5] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-amber-400/5 rounded-full blur-[130px] pointer-events-none" />

      <AuthCard
        badgeLabel="DEVELOPER CONSOLE · /TECH"
        title={
          <>
            DISTRICT<span className="text-amber-400">19</span> TECH
          </>
        }
        subtitle={
          mode === "2FA_ENROLL"
            ? "Scan the QR code in your authenticator app to activate mandatory 2FA."
            : mode === "2FA_CHALLENGE"
              ? "Two-factor verification required (30-minute idle timeout enforced)."
              : mode === "RECOVERY_CODES_SAVED"
                ? "Store these single-use recovery codes securely before entering."
                : "Read-only infrastructure telemetry. Accounts are provisioned via server CLI only."
        }
        error={error}
        bottomNote="Isolated from storefront & admin sessions. 30-minute inactivity timeout enforced."
        footerSlot={
          <div className="flex items-center justify-between text-xs text-[#A3A3A3]">
            <Link
              href="/"
              className="hover:text-[#F5F5F5] transition-colors inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Storefront</span>
            </Link>
            <span className="text-[11px] uppercase tracking-wider">No Public Signup</span>
          </div>
        }
      >
        {mode === "CREDENTIALS" && (
          <form noValidate onSubmit={handleCredentialsOrChallenge} className="space-y-4">
            <AuthField
              id="tech-email"
              label="Developer / Viewer Email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="dev@district19.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
            />
            <PasswordField
              id="tech-password"
              label="Password"
              name="password"
              autoComplete="current-password"
              placeholder="Enter strong password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              required
            />
            <AuthSubmitButton isLoading={loading}>
              <span>Verify Credentials</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </AuthSubmitButton>
          </form>
        )}

        {mode === "2FA_CHALLENGE" && (
          <form noValidate onSubmit={handleCredentialsOrChallenge} className="space-y-4">
            <div className="p-3 rounded-[6px] bg-amber-400/10 border border-amber-400/30 text-amber-200 text-xs">
              Enter your 6-digit authenticator code or redeem a single-use backup recovery code.
            </div>
            {!useRecoveryCode ? (
              <AuthField
                id="tech-totp"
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
                id="tech-recovery"
                label="Backup Recovery Code"
                type="text"
                placeholder="XXXX-XXXX"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                autoFocus
                required
              />
            )}

            <button
              type="button"
              onClick={() => {
                setUseRecoveryCode((v) => !v);
                setError("");
              }}
              className="text-xs text-amber-400 hover:underline"
            >
              {useRecoveryCode
                ? "Use 6-digit authenticator code instead"
                : "Lost device? Use a backup recovery code"}
            </button>

            <AuthSubmitButton isLoading={loading}>
              <ShieldCheck className="w-4 h-4" />
              <span>Unlock /tech Console</span>
            </AuthSubmitButton>

            <button
              type="button"
              onClick={() => {
                setMode("CREDENTIALS");
                setTwoFactorCode("");
                setRecoveryCode("");
                setError("");
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-[#A3A3A3] hover:text-white py-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Back to email & password
            </button>
          </form>
        )}

        {mode === "2FA_ENROLL" && (
          <form noValidate onSubmit={handleEnroll2FA} className="space-y-4">
            {qrCodeDataUrl && (
              <div className="bg-white p-3 rounded-[8px] w-44 h-44 mx-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrCodeDataUrl}
                  alt="District19 Tech 2FA QR Code"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            {manualSecret && (
              <div className="p-2.5 rounded-[6px] bg-[#141414] border border-white/10 flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-[#A3A3A3] select-all">{manualSecret}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(manualSecret);
                    setCopiedSecret(true);
                    setTimeout(() => setCopiedSecret(false), 1500);
                  }}
                  className="text-amber-400 hover:text-amber-300 shrink-0 inline-flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedSecret ? "Copied" : "Copy"}
                </button>
              </div>
            )}
            <AuthField
              id="tech-enroll-code"
              label="Enter First 6-Digit Code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={enrollCode}
              onChange={(e) => setEnrollCode(e.target.value.replace(/[^0-9]/g, ""))}
              autoFocus
              required
            />
            <AuthSubmitButton isLoading={loading}>
              <span>Activate 2FA & Generate Recovery Codes</span>
            </AuthSubmitButton>
          </form>
        )}

        {mode === "RECOVERY_CODES_SAVED" && (
          <div className="space-y-4">
            <div className="p-3 rounded-[6px] bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>2FA enabled. Save these 8 single-use codes — they will not be shown again.</span>
            </div>
            <div className="grid grid-cols-2 gap-2 p-3 rounded-[8px] bg-[#141414] border border-white/10 text-xs font-semibold text-center text-white">
              {generatedRecoveryCodes.map((c) => (
                <div key={c} className="py-1.5 px-2 rounded bg-black/40 border border-white/10">
                  {c}
                </div>
              ))}
            </div>
            <AuthSubmitButton
              type="button"
              onClick={() => window.location.assign("/tech/overview")}
            >
              <span>I Saved These Codes · Enter /tech</span>
              <ArrowRight className="w-4 h-4" />
            </AuthSubmitButton>
          </div>
        )}
      </AuthCard>
    </div>
  );
}

export default function TechLoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#000000] text-[#A3A3A3] flex items-center justify-center text-sm">
          Loading District19 Tech access...
        </div>
      }
    >
      <TechLoginContent />
    </React.Suspense>
  );
}
