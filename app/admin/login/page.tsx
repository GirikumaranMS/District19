"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  ExternalLink,
  QrCode,
  Copy,
  Check,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function AdminLoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  // Mode: "CREDENTIALS" | "2FA_CHALLENGE" | "2FA_SETUP"
  const [mode, setMode] = useState<"CREDENTIALS" | "2FA_CHALLENGE" | "2FA_SETUP">("CREDENTIALS");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  // Mandatory 2FA Setup state
  const [setupToken, setSetupToken] = useState("");
  const [setupData, setSetupData] = useState<{
    secret: string;
    otpauthUrl: string;
    qrCodeDataUrl: string;
    recoveryCodes: string[];
  } | null>(null);
  const [setupVerifyCode, setSetupVerifyCode] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) {
      setError("Please enter your admin credentials.");
      return;
    }

    setLoading(true);
    setError("");

    const res = await login(
      identifier,
      password,
      useRecoveryCode ? undefined : twoFactorCode || undefined,
      useRecoveryCode ? recoveryCode || undefined : undefined
    );
    setLoading(false);

    if (res.success) {
      if (["ADMIN", "SUPER_ADMIN", "MANAGER", "STAFF"].includes(res.user?.role || "")) {
        router.push("/admin");
      } else {
        setError("Access denied: You do not possess administrator privileges.");
      }
    } else if (res.requires2FASetup && res.setupToken) {
      // Trigger mandatory 2FA setup wizard for SUPER_ADMIN
      setSetupToken(res.setupToken);
      loadSetupData(res.setupToken);
    } else if (res.requires2FA) {
      // Prompt for 2FA code
      setMode("2FA_CHALLENGE");
      setError("");
    } else {
      setError(res.message || "Invalid admin credentials. Please verify your login details.");
    }
  };

  const loadSetupData = async (token: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/2fa/setup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-district19-client": "web",
        },
      });
      const data = await res.json();
      if (res.ok && data.secret) {
        setSetupData(data);
        setMode("2FA_SETUP");
      } else {
        setError(data.message || "Failed to initialize 2FA setup.");
      }
    } catch {
      setError("Error initializing two-factor authentication.");
    } finally {
      setLoading(false);
    }
  };

  const handle2FAVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupData || !setupVerifyCode) {
      setError("Please enter the 6-digit code from your authenticator app.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          secret: setupData.secret,
          token: setupVerifyCode,
          recoveryCodes: setupData.recoveryCodes,
          setupToken,
        }),
      });

      const data = await res.json();
      setLoading(false);

      if (res.ok) {
        router.push("/admin");
      } else {
        setError(data.message || "Invalid verification code. Please check your app.");
      }
    } catch {
      setLoading(false);
      setError("Error completing 2FA verification.");
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#070707] text-white flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans selection:bg-amber-500 selection:text-black">
      <meta name="robots" content="noindex, nofollow" />

      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-amber-500/5 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[300px] h-[300px] bg-purple-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md bg-[#0F0F0F] border border-[#222222] p-8 sm:p-10 space-y-7 shadow-2xl relative z-10 rounded-sm">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="relative w-16 h-16 rounded-full overflow-hidden border border-amber-500/40 mx-auto shadow-lg shadow-amber-500/10">
            <Image
              src="/images/logo.png"
              alt="District19 Logo"
              fill
              priority
              className="object-cover"
              sizes="64px"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono font-bold tracking-widest uppercase">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>ADMIN SECURE ACCESS PORTAL</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
            DISTRICT<span className="text-amber-500">19</span> CONTROL
          </h1>
          <p className="text-xs text-neutral-400 font-mono">
            {mode === "2FA_SETUP"
              ? "Mandatory 2FA Setup for Super Administrator"
              : mode === "2FA_CHALLENGE"
              ? "Two-Factor Verification Required"
              : "Authorized personnel only. Sessions are monitored and encrypted."}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 bg-red-950/70 border border-red-800 text-red-400 text-xs font-mono flex items-start gap-2 animate-fade-in">
            <span className="font-bold flex-shrink-0">⚠️ ERROR:</span>
            <span>{error}</span>
          </div>
        )}

        {/* MODE 1: Standard Username/Password Credentials */}
        {mode === "CREDENTIALS" && (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Admin Email or Identifier
              </label>
              <Input
                type="text"
                placeholder="admin@district19.in"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                className="bg-[#141414] border-[#2c2c2c] text-white focus:border-amber-400 font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] font-mono text-neutral-400 hover:text-white flex items-center gap-1"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="bg-[#141414] border-[#2c2c2c] text-white focus:border-amber-400 font-mono text-xs"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full flex items-center justify-center gap-2 text-xs tracking-widest mt-3 bg-amber-500 hover:bg-amber-400 text-black font-extrabold uppercase py-3.5"
            >
              <span>CONTINUE TO DASHBOARD</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        )}

        {/* MODE 2: 2FA Challenge (Code or Recovery Key) */}
        {mode === "2FA_CHALLENGE" && (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div className="p-3 bg-amber-950/30 border border-amber-800/40 text-amber-300 text-xs font-mono">
              Enter the 6-digit code from your authenticator app (Google Authenticator, 1Password, Authy).
            </div>

            {!useRecoveryCode ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  6-Digit Authenticator Code
                </label>
                <Input
                  type="text"
                  placeholder="123456"
                  maxLength={6}
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/[^0-9]/g, ""))}
                  autoFocus
                  required
                  className="bg-[#141414] border-[#2c2c2c] text-white focus:border-amber-400 font-mono text-center text-lg tracking-widest"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  Backup Recovery Code (XXXX-XXXX)
                </label>
                <Input
                  type="text"
                  placeholder="A1B2-C3D4"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                  autoFocus
                  required
                  className="bg-[#141414] border-[#2c2c2c] text-white focus:border-amber-400 font-mono text-center text-sm uppercase tracking-wider"
                />
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setUseRecoveryCode(!useRecoveryCode)}
                className="text-amber-400 hover:underline"
              >
                {useRecoveryCode ? "Use Authenticator App Instead" : "Use Backup Recovery Code"}
              </button>
              <button
                type="button"
                onClick={() => setMode("CREDENTIALS")}
                className="text-neutral-500 hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Back
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full flex items-center justify-center gap-2 text-xs tracking-widest mt-2 bg-amber-500 hover:bg-amber-400 text-black font-extrabold uppercase py-3.5"
            >
              <span>VERIFY 2FA & ACCESS CONSOLE</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        )}

        {/* MODE 3: Mandatory 2FA Setup for Super Admin */}
        {mode === "2FA_SETUP" && setupData && (
          <form onSubmit={handle2FAVerifySubmit} className="space-y-5">
            <div className="p-3 bg-amber-950/30 border border-amber-800/40 text-amber-300 text-xs font-mono space-y-1">
              <div className="font-bold uppercase">⚡ 2FA MANDATORY ENFORCEMENT:</div>
              <p>Scan this QR code with Google Authenticator or 1Password to activate your security token.</p>
            </div>

            {/* QR Code Container */}
            <div className="flex flex-col items-center justify-center p-4 bg-white rounded border border-[#333]">
              {setupData.qrCodeDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={setupData.qrCodeDataUrl}
                  alt="District19 2FA QR Code"
                  width={200}
                  height={200}
                  className="rounded"
                />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center text-black text-xs font-mono">
                  Loading QR Code...
                </div>
              )}
            </div>

            {/* Manual Secret Code Key */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase text-neutral-400 block">
                Manual Setup Secret:
              </label>
              <div className="flex items-center gap-2 bg-[#141414] border border-[#2c2c2c] p-2 rounded text-xs font-mono">
                <span className="flex-1 font-bold text-amber-400 select-all truncate">{setupData.secret}</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(setupData.secret)}
                  className="p-1 hover:text-white text-neutral-400"
                  title="Copy secret"
                >
                  {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Emergency Recovery Codes */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase text-neutral-400 block">
                Single-Use Backup Recovery Codes (Save these now):
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-2 bg-[#121212] border border-[#222] font-mono text-[10px] text-neutral-300">
                {setupData.recoveryCodes.map((code) => (
                  <div key={code} className="p-1 bg-[#1a1a1a] text-center font-bold">
                    {code}
                  </div>
                ))}
              </div>
            </div>

            {/* Verification Code Input */}
            <div className="space-y-1.5 pt-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Confirm 6-Digit Authenticator Code
              </label>
              <Input
                type="text"
                placeholder="123456"
                maxLength={6}
                value={setupVerifyCode}
                onChange={(e) => setSetupVerifyCode(e.target.value.replace(/[^0-9]/g, ""))}
                required
                className="bg-[#141414] border-[#2c2c2c] text-white focus:border-amber-400 font-mono text-center text-lg tracking-widest"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full flex items-center justify-center gap-2 text-xs tracking-widest bg-amber-500 hover:bg-amber-400 text-black font-extrabold uppercase py-3.5"
            >
              <span>CONFIRM 2FA & ACCESS ADMIN</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        )}

        {/* Bottom Actions */}
        <div className="pt-4 border-t border-[#222] flex items-center justify-between text-xs font-mono text-neutral-500">
          <Link
            href={process.env.NEXT_PUBLIC_APP_URL || "/"}
            className="hover:text-white transition-colors flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Public Storefront</span>
          </Link>
          <span className="text-[10px] text-neutral-600">v1.0.0 • 2026</span>
        </div>
      </div>
    </div>
  );
}
