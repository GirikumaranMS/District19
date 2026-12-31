"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthPrimitives";
import { CustomerAuthForm } from "@/components/auth/CustomerAuthForm";
import { sanitizeReturnUrl } from "@/lib/auth/safe-redirect";
import { useAuth } from "@/lib/store/auth-context";

function SignupView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading, refreshUser } = useAuth();
  const redirectUrl = sanitizeReturnUrl(searchParams.get("redirect"), "/account");
  const oauthError = searchParams.get("oauth_error");
  const oauthMode = searchParams.get("oauth");

  const [activeTab, setActiveTab] = useState<"login" | "register">("register");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [redirectBlocked, setRedirectBlocked] = useState(false);

  useEffect(() => {
    if (isLoading || !user || redirectBlocked) return;

    const target = ["SUPER_ADMIN", "MANAGER", "STAFF", "ADMIN"].includes(user.role)
      ? "/admin/dashboard"
      : redirectUrl;

    try {
      const guardKey = `d19_redir_${target}`;
      const prevRaw = sessionStorage.getItem(guardKey);
      const now = Date.now();
      if (prevRaw && now - Number(prevRaw) < 6000) {
        sessionStorage.removeItem(guardKey);
        setRedirectBlocked(true);
        setError("Your session needs to be refreshed. Please sign in or create an account.");
        void refreshUser();
        return;
      }
      sessionStorage.setItem(guardKey, String(now));
    } catch {}

    window.location.replace(target);
  }, [isLoading, user, redirectUrl, redirectBlocked, refreshUser]);

  if (isLoading || (user && !redirectBlocked)) {
    return (
      <div className="w-full max-w-[440px] rounded-[6px] border border-white/10 bg-[#101010] p-8 text-center">
        <div className="text-xs font-mono uppercase tracking-widest text-[#A3A3A3]">
          {user ? "Restored session — redirecting..." : "Checking District19 session..."}
        </div>
      </div>
    );
  }

  return (
    <AuthCard
      badgeLabel="DISTRICT19 MEMBER ACCESS"
      title={
        activeTab === "register" ? (
          "Create your District19 account"
        ) : (
          <>
            DISTRICT<span className="text-amber-400">19</span>
          </>
        )
      }
      subtitle="Create your account to save custom studio designs, sync your bag, and track orders."
      error={error}
      success={success}
    >
      <CustomerAuthForm
        initialTab="register"
        returnUrl={redirectUrl}
        oauthError={oauthError}
        oauthPendingEmailRequired={oauthMode === "email_required"}
        onTabChange={setActiveTab}
        onErrorChange={setError}
        onSuccessChange={setSuccess}
        onAuthenticated={() => {
          router.refresh();
          window.location.assign(redirectUrl);
        }}
      />
    </AuthCard>
  );
}

export default function SignupPage() {
  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 relative overflow-hidden bg-[#0A0A0A]">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-amber-400/5 rounded-full blur-[140px] pointer-events-none" />
      <Suspense
        fallback={
          <div className="text-xs font-mono tracking-widest text-[#A3A3A3]">
            LOADING CREATE ACCOUNT...
          </div>
        }
      >
        <SignupView />
      </Suspense>
    </div>
  );
}
