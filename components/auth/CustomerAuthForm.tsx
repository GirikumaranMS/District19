"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth, UserProfile } from "@/lib/store/auth-context";
import {
  AuthField,
  AuthSubmitButton,
  PasswordField,
  SocialButton,
} from "./AuthPrimitives";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: "Sign-in was cancelled. You can try again or use email and password.",
  popup_blocked: "Your browser blocked the sign-in window. Please allow redirects and try again.",
  network_error: "Unable to reach the authentication provider. Check your connection and retry.",
  account_exists_different_provider:
    "An account with this email already exists under another login method. Please sign in with your existing method.",
  invalid_oauth_state: "Your sign-in session expired. Please try again.",
  email_required: "Please enter an email address to finish creating your account.",
  invalid_profile: "We couldn't read your social profile details. Please try again.",
  provider_not_configured:
    "Google/Facebook login is missing Supabase Auth keys in this environment. Sign in with email and password, or set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY and redeploy.",
  callback_failed:
    "We couldn't complete Google sign-in right now. Please try again, or create/sign in with email and password below.",
  admin_must_use_password:
    "Staff and administrator accounts must sign in with email and password via the Admin portal.",
  account_disabled: "This account has been deactivated. Contact customer support.",
};

function getPasswordStrength(pw: string): { label: string; toneClass: string; score: number } {
  if (!pw) return { label: "", toneClass: "text-[#A3A3A3]", score: 0 };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { label: "Weak — use 8+ characters with numbers & letters", toneClass: "text-red-400", score: 1 };
  if (score <= 2) return { label: "Fair — add numbers or symbols to strengthen", toneClass: "text-amber-400", score: 2 };
  return { label: "Strong password", toneClass: "text-emerald-400", score: 3 };
}

export interface CustomerAuthFormProps {
  initialTab?: "login" | "register";
  returnUrl?: string;
  oauthError?: string | null;
  oauthPendingEmailRequired?: boolean;
  isResetSuccess?: boolean;
  firstInputRef?: React.RefObject<HTMLInputElement>;
  onAuthenticated?: (user: UserProfile) => void;
  onTabChange?: (tab: "login" | "register") => void;
  onErrorChange?: (msg: string) => void;
  onSuccessChange?: (msg: string) => void;
}

export function CustomerAuthForm({
  initialTab = "login",
  returnUrl = "/account",
  oauthError,
  oauthPendingEmailRequired = false,
  isResetSuccess = false,
  firstInputRef,
  onAuthenticated,
  onTabChange,
  onErrorChange,
  onSuccessChange,
}: CustomerAuthFormProps) {
  const { login, register, startOAuthLogin, refreshUser } = useAuth();

  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [needsEmailCompletion, setNeedsEmailCompletion] = useState(oauthPendingEmailRequired);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [needs2FA, setNeeds2FA] = useState(false);

  const [localError, setLocalError] = useState("");
  const [accountNotFoundPrompt, setAccountNotFoundPrompt] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"google" | "facebook" | null>(null);

  useEffect(() => {
    setTab(initialTab);
    onTabChange?.(initialTab);
    setFieldErrors({});
    setNeeds2FA(false);
    setTwoFactorCode("");
  }, [initialTab, onTabChange]);

  useEffect(() => {
    setNeedsEmailCompletion(oauthPendingEmailRequired);
  }, [oauthPendingEmailRequired]);

  useEffect(() => {
    if (oauthError) {
      const msg =
        OAUTH_ERROR_MESSAGES[oauthError] ||
        "Social sign-in could not be completed. Please try again.";
      setLocalError(msg);
      onErrorChange?.(msg);
    }
  }, [oauthError, onErrorChange]);

  useEffect(() => {
    if (isResetSuccess) {
      onSuccessChange?.("Password reset successful. Sign in with your new password.");
    }
  }, [isResetSuccess, onSuccessChange]);

  const setError = (msg: string) => {
    setLocalError(msg);
    onErrorChange?.(msg);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Enter a valid email address.";
    }
    if (!password) {
      errs.password = "Enter your password.";
    }
    if (needs2FA && !/^[0-9]{6}$/.test(twoFactorCode.trim())) {
      errs.twoFactorCode = "Enter the 6-digit authenticator code.";
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    setError("");
    setAccountNotFoundPrompt(false);
    const res = await login(
      email.trim(),
      password,
      needs2FA ? twoFactorCode.trim() : undefined
    );
    setSubmitting(false);

    if (res.requires2FA) {
      setNeeds2FA(true);
      return;
    }

    if (res.success && res.user) {
      onAuthenticated?.(res.user);
    } else {
      if (res.code === "ACCOUNT_NOT_FOUND") {
        setAccountNotFoundPrompt(true);
      }
      setError(res.message || "Invalid email or password.");
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Enter your full name (at least 2 characters).";
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      errs.password = "Password is too short — use at least 8 characters with letters and numbers.";
    } else if (!/[A-Za-z]/.test(password)) {
      errs.password = "Password is too weak — add at least one letter.";
    } else if (!/[0-9]/.test(password)) {
      errs.password = "Password is too weak — add at least one number.";
    }
    if (confirmPassword !== password) errs.confirmPassword = "Passwords do not match.";
    if (!acceptedTerms) errs.terms = "You must agree to the Terms & Conditions and Privacy Policy.";
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      if (errs.password) {
        setError(errs.password);
      } else {
        setError("");
      }
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await register(name.trim(), email.trim(), password);
      if (res.success && res.user) {
        onAuthenticated?.(res.user);
      } else {
        setError(res.message || "We couldn't create your account right now. Please try again.");
      }
    } catch {
      setError("Network error — check your internet connection and try creating your account again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteFacebookEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldErrors({ email: "Enter a valid email address to verify and finish signup." });
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth/oauth/complete-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await refreshUser();
        onAuthenticated?.(data.user);
      } else {
        setError(data.message || "Could not complete Facebook sign-in.");
      }
    } catch {
      setError("Network error while completing sign-in. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialClick = async (provider: "google" | "facebook") => {
    setSocialLoading(provider);
    setError("");
    const res = await startOAuthLogin(provider, returnUrl);
    if (!res.success) {
      setSocialLoading(null);
      setError(res.message || `Could not launch ${provider} sign-in.`);
    }
  };

  if (needsEmailCompletion) {
    return (
      <form onSubmit={handleCompleteFacebookEmail} noValidate className="space-y-4">
        <div className="p-3 rounded-[4px] bg-amber-400/10 border border-amber-400/35 text-xs text-amber-200 leading-relaxed">
          Facebook did not share an email address for your profile. Enter your email to finish creating your District19 account.
        </div>

        <AuthField
          ref={firstInputRef}
          label="Email Address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
        />

        <AuthSubmitButton isLoading={submitting} disabled={Boolean(socialLoading)}>
          <span>Complete Sign In</span>
          <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
        </AuthSubmitButton>

        <button
          type="button"
          onClick={() => setNeedsEmailCompletion(false)}
          className="w-full text-center text-xs text-[#A3A3A3] hover:text-white underline py-1"
        >
          Back to standard sign in
        </button>
      </form>
    );
  }

  const strength = getPasswordStrength(password);

  return (
    <div className="space-y-5">
      {/* Inline error fallback when rendered without outer AuthCard alert */}
      {!onErrorChange && localError && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-3 rounded-[4px] bg-red-950/70 border border-red-800 text-red-200 text-xs space-y-2"
        >
          <p>{localError}</p>
          {accountNotFoundPrompt && tab === "login" && (
            <button
              type="button"
              onClick={() => {
                setTab("register");
                onTabChange?.("register");
                setAccountNotFoundPrompt(false);
                setError("");
                setFieldErrors({});
              }}
              className="text-amber-400 hover:text-amber-300 font-semibold underline"
            >
              Create an account first &rarr;
            </button>
          )}
        </div>
      )}

      {onErrorChange && accountNotFoundPrompt && tab === "login" && (
        <div className="p-3 rounded-[4px] bg-amber-400/10 border border-amber-400/40 text-amber-200 text-xs flex items-center justify-between gap-3">
          <span>New to District19? Create your account first to sign in.</span>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              onTabChange?.("register");
              setAccountNotFoundPrompt(false);
              setError("");
              setFieldErrors({});
            }}
            className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] font-semibold uppercase tracking-wider rounded-[3px] shrink-0"
          >
            Create Account
          </button>
        </div>
      )}

      {/* Mode Tabs: Sign In / Create Account */}
      <div className="grid grid-cols-2 p-1 rounded-[4px] bg-[#161616] border border-white/10">
        <button
          type="button"
          onClick={() => {
            setTab("login");
            onTabChange?.("login");
            setError("");
            setFieldErrors({});
            setNeeds2FA(false);
          }}
          className={`min-h-[38px] text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tab === "login" ? "bg-amber-400 text-[#0A0A0A]" : "text-[#A3A3A3] hover:text-[#F5F5F5]"
            }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("register");
            onTabChange?.("register");
            setError("");
            setFieldErrors({});
            setNeeds2FA(false);
          }}
          className={`min-h-[38px] text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tab === "register" ? "bg-amber-400 text-[#0A0A0A]" : "text-[#A3A3A3] hover:text-[#F5F5F5]"
            }`}
        >
          Create Account
        </button>
      </div>

      {tab === "login" ? (
        <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
          <AuthField
            ref={firstInputRef}
            label="Email Address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            disabled={submitting || Boolean(socialLoading)}
          />

          <PasswordField
            label="Password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            disabled={submitting || Boolean(socialLoading)}
            rightSlot={
              <Link
                href="/forgot-password"
                className="text-xs text-[#A3A3A3] hover:text-amber-400 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
              >
                Forgot password?
              </Link>
            }
          />

          {needs2FA && (
            <AuthField
              label="Authenticator Code (2FA)"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ""))}
              error={fieldErrors.twoFactorCode}
              disabled={submitting}
            />
          )}

          <AuthSubmitButton isLoading={submitting} disabled={Boolean(socialLoading)}>
            <span>{needs2FA ? "Verify & Sign In" : "Sign In"}</span>
            <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
          </AuthSubmitButton>
        </form>
      ) : (
        <form onSubmit={handleRegisterSubmit} noValidate className="space-y-3.5">
          <AuthField
            ref={firstInputRef}
            label="Full Name"
            type="text"
            name="name"
            autoComplete="name"
            placeholder="Arjun Kumar"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
            disabled={submitting || Boolean(socialLoading)}
          />

          <AuthField
            label="Email Address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            disabled={submitting || Boolean(socialLoading)}
          />

          <PasswordField
            label="Password"
            name="password"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            disabled={submitting || Boolean(socialLoading)}
            hintSlot={
              password ? (
                <p className={`text-[11px] font-mono ${strength.toneClass}`}>{strength.label}</p>
              ) : null
            }
          />

          <PasswordField
            label="Confirm Password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={fieldErrors.confirmPassword}
            disabled={submitting || Boolean(socialLoading)}
          />

          <div className="space-y-1 pt-1">
            <label className="flex items-start gap-2.5 text-xs text-[#D4D4D4] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded-[3px] accent-amber-400 bg-[#141414] border-white/25 focus-visible:ring-2 focus-visible:ring-amber-400 shrink-0"
              />
              <span className="leading-relaxed">
                I agree to the{" "}
                <Link href="/terms" className="text-amber-400 hover:underline">
                  Terms &amp; Conditions
                </Link>{" "}
                and{" "}
                <Link href="/privacy-policy" className="text-amber-400 hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {fieldErrors.terms && (
              <p className="text-xs text-red-400" role="alert">
                {fieldErrors.terms}
              </p>
            )}
          </div>

          <AuthSubmitButton isLoading={submitting} disabled={Boolean(socialLoading)}>
            <span>Create Account</span>
            <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
          </AuthSubmitButton>
        </form>
      )}

      {/* Divider + Google & Facebook Social Login Buttons */}
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-white/10" />
        <span className="px-3 text-[11px] font-mono uppercase tracking-wider text-[#A3A3A3]">
          or continue with
        </span>
        <div className="flex-grow border-t border-white/10" />
      </div>

      <div className="space-y-2.5">
        <SocialButton
          provider="google"
          isLoading={socialLoading === "google"}
          disabled={submitting || (Boolean(socialLoading) && socialLoading !== "google")}
          onClick={() => handleSocialClick("google")}
        />
        <SocialButton
          provider="facebook"
          isLoading={socialLoading === "facebook"}
          disabled={submitting || (Boolean(socialLoading) && socialLoading !== "facebook")}
          onClick={() => handleSocialClick("facebook")}
        />
      </div>
    </div>
  );
}
