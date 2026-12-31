"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SignUp } from "@clerk/nextjs";
import { AuthCard } from "@/components/auth/AuthPrimitives";
import { CustomerAuthForm } from "@/components/auth/CustomerAuthForm";
import { sanitizeReturnUrl } from "@/lib/auth/safe-redirect";

function SignupView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = sanitizeReturnUrl(searchParams.get("redirect"), "/account");
  const oauthError = searchParams.get("oauth_error");
  const oauthMode = searchParams.get("oauth");

  const [activeTab, setActiveTab] = useState<"login" | "register">("register");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <div className="w-full max-w-md flex justify-center">
        <SignUp routing="hash" fallbackRedirectUrl={redirectUrl} signInUrl="/login" />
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
        onAuthenticated={() => router.push(redirectUrl)}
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
