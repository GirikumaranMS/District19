"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthPrimitives";
import { CustomerAuthForm } from "@/components/auth/CustomerAuthForm";
import { sanitizeReturnUrl } from "@/lib/auth/safe-redirect";
import { useAuth } from "@/lib/store/auth-context";

function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading, refreshUser } = useAuth();
  const redirectUrl = sanitizeReturnUrl(searchParams.get("redirect"), "/account");
  const isResetSuccess = searchParams.get("reset") === "success";
  const oauthError = searchParams.get("oauth_error");
  const oauthMode = searchParams.get("oauth");

  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [redirectBlocked, setRedirectBlocked] = useState(false);

  useEffect(() => {
    if (isLoading || !user || redirectBlocked) return;

    const target = ["SUPER_ADMIN", "MANAGER", "STAFF", "ADMIN"].includes(user.role)
      ? "/admin/dashboard"
      : redirectUrl;

    // Prevent ping-pong loops when a stale client session disagrees with SSR route guards
    try {
      const guardKey = `d19_redir_${target}`;
      const prevRaw = sessionStorage.getItem(guardKey);
      const now = Date.now();
      if (prevRaw && now - Number(prevRaw) < 6000) {
        sessionStorage.removeItem(guardKey);
        setRedirectBlocked(true);
        setError("Your session needs to be refreshed. Please sign in again to continue.");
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
      subtitle="Sign in to track orders, save designs, and access your wishlist across devices."
      error={error}
      success={success}
    >
      <CustomerAuthForm
        initialTab="login"
        returnUrl={redirectUrl}
        oauthError={oauthError}
        oauthPendingEmailRequired={oauthMode === "email_required"}
        isResetSuccess={isResetSuccess}
        onTabChange={setActiveTab}
        onErrorChange={setError}
        onSuccessChange={setSuccess}
        onAuthenticated={(authenticatedUser) => {
          try {
            sessionStorage.removeItem(`d19_redir_${redirectUrl}`);
          } catch {}
          const dest = ["SUPER_ADMIN", "MANAGER", "STAFF", "ADMIN"].includes(authenticatedUser.role)
            ? "/admin/dashboard"
            : redirectUrl;
          router.refresh();
          window.location.assign(dest);
        }}
      />
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 relative overflow-hidden bg-[#0A0A0A]">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-amber-400/5 rounded-full blur-[140px] pointer-events-none" />
      <Suspense
        fallback={
          <div className="text-xs font-mono tracking-widest text-[#A3A3A3]">
            LOADING SIGN IN...
          </div>
        }
      >
        <LoginView />
      </Suspense>
    </div>
  );
}
